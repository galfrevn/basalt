use std::fs;
use std::hint::black_box;
use std::path::Path;
use std::time::{Duration, Instant};

use basalt_contract::Contract;
use basalt_model::Site;

const ADDRESS: &str = "https://api.x.com/graphql/hash/HomeTimeline";
const COPIES: usize = 14;
const ROUNDS: usize = 60;
const MARKER: &str = "\"__typename\": \"TimelineAddEntries\",\n            \"entries\": [\n";

fn template() -> String {
    let path = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../fixtures/timeline/home.json");
    fs::read_to_string(path).expect("the synthetic home fixture exists")
}

fn entries_of(body: &str) -> (usize, usize) {
    let start = body.find(MARKER).expect("the fixture adds entries") + MARKER.len();
    let end = start
        + body[start..]
            .find("\n            ]")
            .expect("the entries end");
    (start, end)
}

fn large(body: &str) -> String {
    let (start, end) = entries_of(body);
    let entries = &body[start..end];
    let copies = (1..COPIES)
        .map(|copy| entries.replace("19000000000000", &format!("19{copy:02}00000000")))
        .collect::<Vec<_>>();
    format!(
        "{}{},\n{}{}",
        &body[..start],
        entries,
        copies.join(",\n"),
        &body[end..]
    )
}

fn median(mut samples: Vec<Duration>) -> Duration {
    samples.sort();
    samples[samples.len() / 2]
}

fn main() {
    let body = large(&template());
    let page = Contract
        .read(ADDRESS, &body)
        .expect("the large page parses")
        .expect("the large page is a timeline")
        .page;
    let (median_read, fastest_read) = timed(|| {
        black_box(Contract.read(ADDRESS, black_box(&body)).ok());
    });
    println!(
        "home timeline bytes={} entries={} median_us={} fastest_us={} rounds={ROUNDS}",
        body.len(),
        page.entries.len(),
        median_read.as_micros(),
        fastest_read.as_micros(),
    );
    let portraits = Contract.portraits(&body).len();
    let (median_portraits, fastest_portraits) = timed(|| {
        black_box(Contract.portraits(black_box(&body)));
    });
    println!(
        "author cards bytes={} portraits={portraits} median_us={} fastest_us={} rounds={ROUNDS}",
        body.len(),
        median_portraits.as_micros(),
        fastest_portraits.as_micros(),
    );
}

fn timed(mut work: impl FnMut()) -> (Duration, Duration) {
    let samples = (0..ROUNDS)
        .map(|_| {
            let started = Instant::now();
            work();
            started.elapsed()
        })
        .collect::<Vec<_>>();
    let fastest = *samples.iter().min().expect("rounds ran");
    (median(samples), fastest)
}
