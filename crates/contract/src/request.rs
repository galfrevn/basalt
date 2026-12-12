use basalt_model::Cursor;
use serde::de::DeserializeOwned;

#[derive(Default, serde::Deserialize)]
struct Paging {
    #[serde(default)]
    cursor: Option<String>,
}

pub(crate) struct Request {
    address: String,
    variables: Option<String>,
}

impl Request {
    pub(crate) fn new(address: String, variables: Option<String>) -> Self {
        Self { address, variables }
    }

    pub(crate) fn address(&self) -> &str {
        &self.address
    }

    pub(crate) fn variables<Variables: DeserializeOwned + Default>(&self) -> Variables {
        self.variables
            .as_deref()
            .and_then(|text| serde_json::from_str(text).ok())
            .unwrap_or_default()
    }

    pub(crate) fn cursor(&self) -> Option<Cursor> {
        self.variables::<Paging>().cursor.map(Cursor)
    }
}
