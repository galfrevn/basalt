use std::collections::BTreeSet;

const HANDLER: &str = include_str!("main.rs");
const MANIFEST: &str = include_str!("../build.rs");
const INTERFACE: &str = include_str!("../capabilities/interface.json");
const POPOVER: &str = include_str!("../capabilities/tray.json");
const TRANSPORT: &str = include_str!("../../ui/src/host/tauri.ts");
const PUBLISHED: &str = include_str!("../../ui/src/host/published.ts");
const SOURCE: &str = include_str!("../../ui/src/tray/source.ts");

fn between<'a>(source: &'a str, opening: &str, closing: &str) -> &'a str {
    let start = source.find(opening).expect("an opening marker") + opening.len();
    let rest = &source[start..];
    &rest[..rest.find(closing).expect("a closing marker")]
}

fn registered() -> BTreeSet<String> {
    between(HANDLER, "generate_handler![", "])")
        .split(',')
        .map(|name| name.trim().trim_start_matches("commands::").to_owned())
        .filter(|name| !name.is_empty())
        .collect()
}

fn declared() -> BTreeSet<String> {
    between(MANIFEST, "COMMANDS: &[&str] = &[", "];")
        .split(',')
        .map(|name| name.trim().trim_matches('"').to_owned())
        .filter(|name| !name.is_empty())
        .collect()
}

#[derive(serde::Deserialize)]
struct Capability {
    permissions: Vec<String>,
}

fn allowed(capability: &str) -> BTreeSet<String> {
    let parsed: Capability = serde_json::from_str(capability).expect("a capability");
    parsed
        .permissions
        .iter()
        .filter_map(|permission| permission.strip_prefix("allow-"))
        .map(|name| name.replace('-', "_"))
        .collect()
}

fn invoked(source: &str) -> BTreeSet<String> {
    let mut names = BTreeSet::new();
    let mut rest = source;
    while let Some(position) = rest.find("invoke") {
        rest = &rest[position + "invoke".len()..];
        let call = if let Some(plain) = rest.strip_prefix('(') {
            plain
        } else if let Some(generic) = rest.strip_prefix('<') {
            match generic.find(">(") {
                Some(end) => &generic[end + 2..],
                None => continue,
            }
        } else {
            continue;
        };
        if let Some(quoted) = call.strip_prefix('"')
            && let Some(end) = quoted.find('"')
        {
            names.insert(quoted[..end].to_owned());
        }
    }
    names
}

fn missing<'a>(called: &'a BTreeSet<String>, allowed: &'a BTreeSet<String>) -> Vec<&'a String> {
    called.difference(allowed).collect()
}

#[test]
fn every_registered_command_is_declared_for_the_permission_system() {
    assert_eq!(registered(), declared());
}

#[test]
fn every_command_the_interface_calls_is_allowed_in_its_capability() {
    let called: BTreeSet<String> = invoked(TRANSPORT)
        .union(&invoked(PUBLISHED))
        .cloned()
        .collect();
    assert!(!called.is_empty());
    assert_eq!(missing(&called, &allowed(INTERFACE)), Vec::<&String>::new());
}

#[test]
fn every_command_the_menu_bar_calls_is_allowed_in_its_capability() {
    let called: BTreeSet<String> = invoked(SOURCE)
        .union(&invoked(PUBLISHED))
        .cloned()
        .collect();
    assert!(!called.is_empty());
    assert_eq!(missing(&called, &allowed(POPOVER)), Vec::<&String>::new());
}

#[test]
fn a_capability_allows_only_commands_the_application_registers() {
    let registered = registered();
    for capability in [INTERFACE, POPOVER] {
        assert_eq!(
            missing(&allowed(capability), &registered),
            Vec::<&String>::new()
        );
    }
}
