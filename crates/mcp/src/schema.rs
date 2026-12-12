use std::collections::BTreeMap;

use serde::Serialize;

#[derive(Serialize)]
#[serde(tag = "type", rename_all = "lowercase")]
pub enum Schema {
    Object {
        properties: BTreeMap<&'static str, Schema>,
        required: Vec<&'static str>,
        #[serde(rename = "additionalProperties")]
        has_additional_properties: bool,
    },
    String {
        description: &'static str,
        #[serde(rename = "enum", skip_serializing_if = "Vec::is_empty")]
        choices: Vec<&'static str>,
        #[serde(rename = "minLength")]
        shortest: u16,
    },
    Integer {
        description: &'static str,
        minimum: u16,
        maximum: u16,
        default: u16,
    },
}

impl Schema {
    pub fn object<const COUNT: usize>(
        properties: [(&'static str, Schema); COUNT],
        required: &[&'static str],
    ) -> Self {
        Self::Object {
            properties: BTreeMap::from(properties),
            required: required.to_vec(),
            has_additional_properties: false,
        }
    }

    pub fn text(description: &'static str) -> Self {
        Self::String {
            description,
            choices: Vec::new(),
            shortest: 1,
        }
    }
}
