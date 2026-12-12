const UNIT: &str = "bytes=";

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ByteRange {
    From(u64),
    Between(u64, u64),
    Last(u64),
}

impl ByteRange {
    pub fn parse(header: &str) -> Option<Self> {
        let ranges = header.trim().strip_prefix(UNIT)?;
        if ranges.contains(',') {
            return None;
        }
        let (first, last) = ranges.split_once('-')?;
        let (first, last) = (first.trim(), last.trim());
        match (first.is_empty(), last.is_empty()) {
            (false, true) => Some(Self::From(first.parse().ok()?)),
            (false, false) => {
                let (first, last) = (first.parse().ok()?, last.parse().ok()?);
                (first <= last).then_some(Self::Between(first, last))
            }
            (true, false) => Some(Self::Last(last.parse().ok()?)),
            (true, true) => None,
        }
    }
}

pub fn content_range(header: &str) -> Option<(Option<(u64, u64)>, u64)> {
    let (span, total) = header.trim().strip_prefix("bytes ")?.split_once('/')?;
    let total = total.trim().parse().ok()?;
    if span.trim() == "*" {
        return Some((None, total));
    }
    let (first, last) = span.split_once('-')?;
    Some((
        Some((first.trim().parse().ok()?, last.trim().parse().ok()?)),
        total,
    ))
}
