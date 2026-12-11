use time::OffsetDateTime;

const MILLISECONDS_PER_SECOND: i64 = 1000;

pub(crate) fn format_milliseconds(milliseconds: i64) -> Option<String> {
    let datetime =
        OffsetDateTime::from_unix_timestamp(milliseconds.div_euclid(MILLISECONDS_PER_SECOND))
            .ok()?;
    Some(format!(
        "{:04}-{:02}-{:02}T{:02}:{:02}:{:02}Z",
        datetime.year(),
        u8::from(datetime.month()),
        datetime.day(),
        datetime.hour(),
        datetime.minute(),
        datetime.second()
    ))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn milliseconds_since_the_epoch_become_rfc_3339_in_utc() {
        assert_eq!(
            format_milliseconds(1_539_202_764_000).as_deref(),
            Some("2018-10-10T20:19:24Z")
        );
    }

    #[test]
    fn the_fraction_of_a_second_is_dropped() {
        assert_eq!(
            format_milliseconds(1_704_067_199_999).as_deref(),
            Some("2023-12-31T23:59:59Z")
        );
    }

    #[test]
    fn a_moment_out_of_range_has_no_date() {
        assert_eq!(format_milliseconds(i64::MAX), None);
    }
}
