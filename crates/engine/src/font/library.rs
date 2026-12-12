use std::sync::OnceLock;

pub trait FontLibrary {
    fn families(&self) -> &[String];
}

pub struct InstalledFonts;

impl FontLibrary for InstalledFonts {
    fn families(&self) -> &[String] {
        static FAMILIES: OnceLock<Vec<String>> = OnceLock::new();
        FAMILIES.get_or_init(|| tidy(read()))
    }
}

#[cfg(target_os = "macos")]
fn read() -> Vec<String> {
    use objc2_core_foundation::{CFArray, CFRetained, CFString};
    use objc2_core_text::CTFontManagerCopyAvailableFontFamilyNames;

    let names = unsafe { CTFontManagerCopyAvailableFontFamilyNames() };
    let names = unsafe { CFRetained::cast_unchecked::<CFArray<CFString>>(names) };
    names.iter().map(|name| name.to_string()).collect()
}

#[cfg(not(target_os = "macos"))]
fn read() -> Vec<String> {
    Vec::new()
}

fn tidy(mut names: Vec<String>) -> Vec<String> {
    names.retain(|name| !name.trim().is_empty() && !name.starts_with('.'));
    names.sort_by_cached_key(|name| (name.to_lowercase(), name.clone()));
    names.dedup();
    names
}

#[cfg(test)]
mod tests {
    use super::tidy;

    #[test]
    fn installed_families_are_sorted_without_case_and_listed_once() {
        let names = [
            "Zapfino",
            "bodoni 72",
            "Georgia",
            "Avenir",
            "Georgia",
            ".Hidden",
            " ",
        ]
        .map(String::from)
        .to_vec();
        assert_eq!(tidy(names), ["Avenir", "bodoni 72", "Georgia", "Zapfino"]);
    }
}
