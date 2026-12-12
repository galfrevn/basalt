use basalt_model::{FontCatalog, FontChoice, FontGroup};

use super::FontLibrary;

enum Suggestion {
    BuiltIn {
        identifier: &'static str,
        title: &'static str,
    },
    Family(&'static str),
}

const BODY: &[Suggestion] = &[
    Suggestion::BuiltIn {
        identifier: "jakarta",
        title: "Plus Jakarta Sans",
    },
    Suggestion::BuiltIn {
        identifier: "system",
        title: "System",
    },
    Suggestion::BuiltIn {
        identifier: "serif",
        title: "New York",
    },
    Suggestion::BuiltIn {
        identifier: "rounded",
        title: "SF Pro Rounded",
    },
    Suggestion::Family("Helvetica Neue"),
    Suggestion::Family("Avenir Next"),
    Suggestion::Family("Charter"),
    Suggestion::Family("Iowan Old Style"),
    Suggestion::Family("Georgia"),
    Suggestion::Family("Palatino"),
    Suggestion::BuiltIn {
        identifier: "mono",
        title: "SF Mono",
    },
];

const CODE: &[Suggestion] = &[
    Suggestion::BuiltIn {
        identifier: "jetbrains",
        title: "JetBrains Mono",
    },
    Suggestion::BuiltIn {
        identifier: "mono",
        title: "SF Mono",
    },
    Suggestion::Family("Menlo"),
    Suggestion::Family("Monaco"),
    Suggestion::Family("Courier New"),
];

pub fn font_catalog(library: &impl FontLibrary) -> FontCatalog {
    let installed = library.families();
    FontCatalog {
        body: group(BODY, installed),
        code: group(CODE, installed),
    }
}

pub fn is_offered(group: &FontGroup, identifier: &str) -> bool {
    group
        .curated
        .iter()
        .any(|choice| choice.identifier == identifier)
        || group.installed.iter().any(|family| family == identifier)
}

fn group(suggestions: &[Suggestion], installed: &[String]) -> FontGroup {
    let is_installed = |family: &str| installed.iter().any(|name| name == family);
    let is_suggested = |family: &str| {
        suggestions
            .iter()
            .any(|suggestion| matches!(suggestion, Suggestion::Family(name) if *name == family))
    };
    FontGroup {
        curated: suggestions
            .iter()
            .filter_map(|suggestion| match suggestion {
                Suggestion::BuiltIn { identifier, title } => Some(choice(identifier, title)),
                Suggestion::Family(family) => {
                    (installed.is_empty() || is_installed(family)).then(|| choice(family, family))
                }
            })
            .collect(),
        installed: installed
            .iter()
            .filter(|family| !is_suggested(family))
            .cloned()
            .collect(),
    }
}

fn choice(identifier: &str, title: &str) -> FontChoice {
    FontChoice {
        identifier: String::from(identifier),
        title: String::from(title),
    }
}

#[cfg(test)]
mod tests {
    use super::{FontLibrary, font_catalog, is_offered};

    struct Listed(Vec<String>);

    impl FontLibrary for Listed {
        fn families(&self) -> &[String] {
            &self.0
        }
    }

    fn listed(families: &[&str]) -> Listed {
        Listed(families.iter().copied().map(String::from).collect())
    }

    fn identifiers(choices: &[basalt_model::FontChoice]) -> Vec<&str> {
        choices
            .iter()
            .map(|choice| choice.identifier.as_str())
            .collect()
    }

    #[test]
    fn suggested_fonts_come_first_and_installed_families_skip_the_suggested_ones() {
        let catalog = font_catalog(&listed(&[
            "Avenir Next",
            "Charter",
            "Fira Sans",
            "Georgia",
            "Menlo",
            "Zapfino",
        ]));
        assert_eq!(
            identifiers(&catalog.body.curated),
            [
                "jakarta",
                "system",
                "serif",
                "rounded",
                "Avenir Next",
                "Charter",
                "Georgia",
                "mono"
            ]
        );
        assert_eq!(catalog.body.installed, ["Fira Sans", "Menlo", "Zapfino"]);
        assert_eq!(
            identifiers(&catalog.code.curated),
            ["jetbrains", "mono", "Menlo"]
        );
        assert_eq!(
            catalog.code.installed,
            ["Avenir Next", "Charter", "Fira Sans", "Georgia", "Zapfino"]
        );
    }

    #[test]
    fn without_an_installed_list_every_suggested_font_is_offered() {
        let catalog = font_catalog(&listed(&[]));
        assert_eq!(
            identifiers(&catalog.body.curated),
            [
                "jakarta",
                "system",
                "serif",
                "rounded",
                "Helvetica Neue",
                "Avenir Next",
                "Charter",
                "Iowan Old Style",
                "Georgia",
                "Palatino",
                "mono"
            ]
        );
        assert_eq!(
            identifiers(&catalog.code.curated),
            ["jetbrains", "mono", "Menlo", "Monaco", "Courier New"]
        );
        assert!(catalog.body.installed.is_empty());
    }

    #[test]
    fn a_font_is_offered_when_suggested_or_installed() {
        let catalog = font_catalog(&listed(&["Fira Sans", "Georgia"]));
        assert!(is_offered(&catalog.body, "jakarta"));
        assert!(is_offered(&catalog.body, "system"));
        assert!(is_offered(&catalog.body, "Georgia"));
        assert!(is_offered(&catalog.body, "Fira Sans"));
        assert!(!is_offered(&catalog.body, "Charter"));
        assert!(!is_offered(&catalog.code, "Menlo"));
    }
}
