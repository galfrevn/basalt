use std::sync::mpsc;

use basalt_engine::Fetch;
use block2::RcBlock;
use objc2::rc::Retained;
use objc2_foundation::{
    NSData, NSError, NSHTTPURLResponse, NSString, NSURL, NSURLResponse, NSURLSession,
    NSURLSessionConfiguration,
};

const SUCCESS: isize = 200;
const TIMEOUT_SECONDS: f64 = 30.0;

pub struct Session {
    session: Retained<NSURLSession>,
}

impl Session {
    pub fn new() -> Self {
        let configuration = NSURLSessionConfiguration::ephemeralSessionConfiguration();
        configuration.setURLCache(None);
        configuration.setHTTPShouldSetCookies(false);
        configuration.setTimeoutIntervalForRequest(TIMEOUT_SECONDS);
        Self {
            session: NSURLSession::sessionWithConfiguration(&configuration),
        }
    }
}

impl Fetch for Session {
    fn fetch(&self, address: &str) -> Option<Vec<u8>> {
        let location = NSURL::URLWithString(&NSString::from_str(address))?;
        let (sender, receiver) = mpsc::channel();
        let completion = RcBlock::new(
            move |data: *mut NSData, response: *mut NSURLResponse, _: *mut NSError| {
                let data = unsafe { data.as_ref() };
                let response = unsafe { response.as_ref() };
                let status = response
                    .and_then(|response| response.downcast_ref::<NSHTTPURLResponse>())
                    .map(NSHTTPURLResponse::statusCode);
                let body = data.filter(|_| status == Some(SUCCESS)).map(NSData::to_vec);
                sender.send(body).ok();
            },
        );
        let task = unsafe {
            self.session
                .dataTaskWithURL_completionHandler(&location, &completion)
        };
        task.resume();
        receiver.recv().ok().flatten()
    }
}
