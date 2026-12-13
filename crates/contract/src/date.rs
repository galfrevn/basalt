use time::OffsetDateTime;
use time::format_description::well_known::Rfc3339;
use time::macros::format_description;

const MILLISECONDS_PER_SECOND: i64 = 1000;

const ACCOUNT_DATE: &[time::format_description::BorrowedFormatItem<'_>] = format_description!(
    "[weekday repr:short] [month repr:short] [day] [hour]:[minute]:[second] [offset_hour \
     sign:mandatory][offset_minute] [year]"
);

pub(crate) fn format_account_date(text: &str) -> Option<String> {
    let datetime = OffsetDateTime::parse(text, ACCOUNT_DATE).ok()?;
    format_milliseconds(datetime.unix_timestamp() * MILLISECONDS_PER_SECOND)
}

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

pub(crate) fn format_instant(text: &str) -> Option<String> {
    let datetime = OffsetDateTime::parse(text, &Rfc3339).ok()?;
    format_milliseconds(datetime.unix_timestamp() * MILLISECONDS_PER_SECOND)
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
    fn an_instant_with_a_fraction_becomes_rfc_3339_in_utc_without_it() {
        assert_eq!(
            format_instant("2025-12-05T04:19:09.298Z").as_deref(),
            Some("2025-12-05T04:19:09Z")
        );
    }

    #[test]
    fn an_instant_with_an_offset_is_moved_to_utc() {
        assert_eq!(
            format_instant("2025-12-05T01:19:09-03:00").as_deref(),
            Some("2025-12-05T04:19:09Z")
        );
    }

    #[test]
    fn text_that_is_not_an_instant_has_no_date() {
        assert_eq!(format_instant("yesterday"), None);
    }

    #[test]
    fn the_day_an_account_joined_becomes_rfc_3339_in_utc() {
        assert_eq!(
            format_account_date("Wed Oct 10 20:19:24 +0000 2018").as_deref(),
            Some("2018-10-10T20:19:24Z")
        );
    }

    #[test]
    fn text_that_is_not_a_joining_day_has_no_date() {
        assert_eq!(format_account_date("2018-10-10"), None);
    }

    #[test]
    fn a_moment_out_of_range_has_no_date() {
        assert_eq!(format_milliseconds(i64::MAX), None);
    }
}
