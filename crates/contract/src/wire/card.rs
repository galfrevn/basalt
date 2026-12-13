#[derive(serde::Deserialize)]
pub(crate) struct WireCard {
    #[serde(default)]
    pub legacy: Option<WireLegacyCard>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireLegacyCard {
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub url: Option<String>,
    #[serde(default)]
    pub binding_values: Vec<WireBinding>,
}

impl WireLegacyCard {
    pub(crate) fn text(&self, key: &str) -> Option<&str> {
        self.binding_values
            .iter()
            .find(|binding| binding.key == key)?
            .value
            .as_ref()?
            .string_value
            .as_deref()
            .map(str::trim)
            .filter(|value| !value.is_empty())
    }

    pub(crate) fn flag(&self, key: &str) -> bool {
        self.binding_values
            .iter()
            .find(|binding| binding.key == key)
            .and_then(|binding| binding.value.as_ref()?.boolean_value)
            .unwrap_or_default()
    }
}

#[derive(serde::Deserialize)]
pub(crate) struct WireBinding {
    pub key: String,
    #[serde(default)]
    pub value: Option<WireBindingValue>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireBindingValue {
    #[serde(default)]
    pub string_value: Option<String>,
    #[serde(default)]
    pub boolean_value: Option<bool>,
    #[serde(default)]
    pub image_value: Option<WireImageValue>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireImageValue {
    pub url: String,
    #[serde(default)]
    pub width: u32,
    #[serde(default)]
    pub height: u32,
}
