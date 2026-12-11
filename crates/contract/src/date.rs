use time::UtcOffset;

use crate::error::ContractError;

const FORMAT: &str = "[weekday repr:short] [month repr:short] [day] [hour]:[minute]:[second] [offset_hour sign:mandatory][offset_minute] [year]";

pub(super) fn parse_created_at(raw: &str) -> Result<String, ContractError> {
    let description = time::format_description::parse_borrowed::<2>(FORMAT)
        .expect("the date format description must be valid");
    let datetime = time::OffsetDateTime::parse(raw, &description)
        .map_err(|_| ContractError::InvalidDate(raw.to_string()))?;
    let utc_datetime = datetime.to_offset(UtcOffset::UTC);
    Ok(format_offset_datetime(&utc_datetime))
}

fn format_offset_datetime(datetime: &time::OffsetDateTime) -> String {
    let year = datetime.year();
    let month = u8::from(datetime.month());
    let day = datetime.day();
    let hour = datetime.hour();
    let minute = datetime.minute();
    let second = datetime.second();
    format!("{year:04}-{month:02}-{day:02}T{hour:02}:{minute:02}:{second:02}Z")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_twitter_date_becomes_rfc_3339() {
        let result = parse_created_at("Wed Oct 10 20:19:24 +0000 2018").unwrap();
        assert_eq!(result, "2018-10-10T20:19:24Z");
    }

    #[test]
    fn a_date_with_positive_offset_is_converted_to_utc() {
        let result = parse_created_at("Mon Apr 15 14:30:00 +0200 2024").unwrap();
        assert_eq!(result, "2024-04-15T12:30:00Z");
    }

    #[test]
    fn a_date_with_negative_offset_is_converted_to_utc() {
        let result = parse_created_at("Fri Jan 05 22:45:00 -0500 2024").unwrap();
        assert_eq!(result, "2024-01-06T03:45:00Z");
    }
}
