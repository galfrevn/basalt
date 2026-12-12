use basalt_model::Cursor;
use serde::de::DeserializeOwned;

#[derive(Default, serde::Deserialize)]
struct Paging {
    #[serde(default)]
    cursor: Option<String>,
}

pub(crate) struct Request {
    variables: Option<String>,
}

impl Request {
    pub(crate) fn new(variables: Option<String>) -> Self {
        Self { variables }
    }

    pub(crate) fn variables<Variables: DeserializeOwned + Default>(&self) -> Variables {
        self.variables
            .as_deref()
            .and_then(|text| serde_json::from_str(text).ok())
            .unwrap_or_default()
    }

    pub(crate) fn text(&self) -> Option<&str> {
        self.variables.as_deref()
    }

    pub(crate) fn cursor(&self) -> Option<Cursor> {
        self.variables::<Paging>().cursor.map(Cursor)
    }
}
