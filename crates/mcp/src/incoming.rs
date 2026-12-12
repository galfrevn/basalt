use serde::{Deserialize, Serialize};
use serde_json::value::RawValue;

#[derive(Clone, Debug, PartialEq, Eq, Deserialize, Serialize)]
#[serde(untagged)]
pub enum RequestIdentifier {
    Number(i64),
    Text(String),
}

#[derive(Deserialize)]
pub struct Incoming {
    #[serde(rename = "jsonrpc")]
    pub version: String,
    #[serde(rename = "id", default)]
    pub identifier: Option<RequestIdentifier>,
    #[serde(default)]
    pub method: Option<String>,
    #[serde(rename = "params", default)]
    pub parameters: Option<Box<RawValue>>,
}
