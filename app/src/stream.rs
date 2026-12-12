use std::sync::mpsc;

use basalt_engine::{FetchRange, Fetched};
use block2::RcBlock;
use objc2::rc::Retained;
use objc2_foundation::{
    NSData, NSError, NSHTTPURLResponse, NSMutableURLRequest, NSString, NSURL, NSURLResponse,
    NSURLSession, NSURLSessionConfiguration,
};

const TIMEOUT_SECONDS: f64 = 30.0;

pub struct Stream {
    session: Retained<NSURLSession>,
    referrer: String,
    agent: &'static str,
}

impl Stream {
    pub fn new(referrer: &str, agent: &'static str) -> Self {
        let configuration = NSURLSessionConfiguration::ephemeralSessionConfiguration();
        configuration.setURLCache(None);
        configuration.setHTTPShouldSetCookies(false);
        configuration.setTimeoutIntervalForRequest(TIMEOUT_SECONDS);
        Self {
            session: NSURLSession::sessionWithConfiguration(&configuration),
            referrer: referrer.to_owned(),
            agent,
        }
    }
}

impl FetchRange for Stream {
    fn fetch_range(&self, address: &str, first: u64, last: u64) -> Option<Fetched> {
        let location = NSURL::URLWithString(&NSString::from_str(address))?;
        let request = NSMutableURLRequest::requestWithURL(&location);
        for (field, value) in [
            ("Range", format!("bytes={first}-{last}")),
            ("Referer", self.referrer.clone()),
            ("User-Agent", String::from(self.agent)),
        ] {
            request.setValue_forHTTPHeaderField(
                Some(&NSString::from_str(&value)),
                &NSString::from_str(field),
            );
        }
        let (sender, receiver) = mpsc::channel();
        let completion = RcBlock::new(
            move |data: *mut NSData, response: *mut NSURLResponse, _: *mut NSError| {
                let data = unsafe { data.as_ref() };
                let response = unsafe { response.as_ref() }
                    .and_then(|response| response.downcast_ref::<NSHTTPURLResponse>());
                let fetched = response.map(|response| Fetched {
                    status: u16::try_from(response.statusCode()).unwrap_or_default(),
                    content_range: response
                        .valueForHTTPHeaderField(&NSString::from_str("Content-Range"))
                        .map(|value| value.to_string()),
                    bytes: data.map(NSData::to_vec).unwrap_or_default(),
                });
                sender.send(fetched).ok();
            },
        );
        let task = unsafe {
            self.session
                .dataTaskWithRequest_completionHandler(&request, &completion)
        };
        task.resume();
        receiver.recv().ok().flatten()
    }
}
