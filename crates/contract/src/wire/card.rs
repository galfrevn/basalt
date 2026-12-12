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
