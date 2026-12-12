use serde_json::Value;

const DEPTH_LIMIT: usize = 7;
const PATH_LIMIT: usize = 80;

pub(crate) fn shape(variables: Option<&str>, body: &str) -> String {
    let variable_keys = variables
        .and_then(|text| serde_json::from_str::<Value>(text).ok())
        .map(|value| match value {
            Value::Object(map) => map.keys().cloned().collect::<Vec<_>>().join(","),
            _ => String::new(),
        })
        .unwrap_or_default();
    let mut paths = Vec::new();
    match serde_json::from_str::<Value>(body) {
        Ok(value) => walk(&value, String::new(), 0, &mut paths),
        Err(_) => paths.push("unparsable".into()),
    }
    format!("variables=[{variable_keys}] paths=[{}]", paths.join(" "))
}

fn walk(value: &Value, path: String, depth: usize, paths: &mut Vec<String>) {
    if paths.len() >= PATH_LIMIT {
        return;
    }
    match value {
        Value::Object(map) => {
            let kind = map
                .get("__typename")
                .and_then(Value::as_str)
                .filter(|name| {
                    name.chars()
                        .all(|character| character.is_ascii_alphanumeric())
                })
                .map(|name| format!("<{name}>"))
                .unwrap_or_default();
            if depth >= DEPTH_LIMIT {
                paths.push(format!("{path}{kind}{{{}}}", map.len()));
                return;
            }
            if map.is_empty() {
                paths.push(format!("{path}{kind}{{}}"));
            }
            for (key, child) in map {
                if key == "__typename" {
                    continue;
                }
                walk(child, format!("{path}{kind}.{key}"), depth + 1, paths);
            }
        }
        Value::Array(items) => match items.first() {
            Some(first) => walk(first, format!("{path}[{}]", items.len()), depth + 1, paths),
            None => paths.push(format!("{path}[0]")),
        },
        _ => paths.push(path),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_shape_names_keys_and_types_but_never_values() {
        let described = shape(
            Some(r#"{"userId":"12345","count":20}"#),
            r#"{"data":{"user":{"result":{"__typename":"User","rest_id":"12345","core":{"name":"Private Name"}}}},"list":[{"text":"secret"}]}"#,
        );
        assert!(described.contains("variables=[count,userId]"));
        assert!(described.contains(".data.user.result<User>.rest_id"));
        assert!(described.contains(".data.user.result<User>.core.name"));
        assert!(described.contains(".list[1].text"));
        assert!(!described.contains("12345"));
        assert!(!described.contains("Private Name"));
        assert!(!described.contains("secret"));
    }

    #[test]
    fn a_body_that_is_not_json_is_named_unparsable() {
        assert_eq!(shape(None, "<html>"), "variables=[] paths=[unparsable]");
    }
}
