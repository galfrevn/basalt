const UNDETERMINED: &str = "und";

const NAMES: &[(&str, &str)] = &[
    ("ar", "Arabic"),
    ("bn", "Bengali"),
    ("ca", "Catalan"),
    ("cs", "Czech"),
    ("da", "Danish"),
    ("de", "German"),
    ("el", "Greek"),
    ("en", "English"),
    ("es", "Spanish"),
    ("eu", "Basque"),
    ("fa", "Persian"),
    ("fi", "Finnish"),
    ("fr", "French"),
    ("he", "Hebrew"),
    ("hi", "Hindi"),
    ("hu", "Hungarian"),
    ("id", "Indonesian"),
    ("it", "Italian"),
    ("ja", "Japanese"),
    ("ko", "Korean"),
    ("nl", "Dutch"),
    ("no", "Norwegian"),
    ("pl", "Polish"),
    ("pt", "Portuguese"),
    ("ro", "Romanian"),
    ("ru", "Russian"),
    ("sv", "Swedish"),
    ("th", "Thai"),
    ("tr", "Turkish"),
    ("uk", "Ukrainian"),
    ("vi", "Vietnamese"),
    ("zh", "Chinese"),
];

pub struct Language;

impl Language {
    pub fn name(code: &str) -> Option<&'static str> {
        let code = code.split(['-', '_']).next().unwrap_or(code);
        NAMES
            .iter()
            .find(|(known, _)| known.eq_ignore_ascii_case(code))
            .map(|(_, name)| *name)
    }

    pub fn is_known(code: &str) -> bool {
        !code.is_empty() && !code.eq_ignore_ascii_case(UNDETERMINED)
    }
}

#[cfg(test)]
mod tests {
    use super::Language;

    #[test]
    fn a_code_the_site_reports_becomes_the_name_a_reader_recognizes() {
        assert_eq!(Language::name("ja"), Some("Japanese"));
    }

    #[test]
    fn a_regional_code_keeps_the_name_of_its_language() {
        assert_eq!(Language::name("pt-BR"), Some("Portuguese"));
    }

    #[test]
    fn a_code_outside_the_table_has_no_name() {
        assert_eq!(Language::name("xx"), None);
    }

    #[test]
    fn a_post_the_site_could_not_place_has_no_language() {
        assert!(!Language::is_known("und"));
        assert!(!Language::is_known(""));
        assert!(Language::is_known("ja"));
    }
}
