use serde::{Deserialize, Serialize};
use ts_rs::TS;

mod event;
mod failure;
mod provider;
mod task;

pub use event::AssistantEvent;
pub use failure::AssistantFailure;
pub use provider::Provider;
pub use task::AssistantTask;

const LOCAL_ADDRESS: &str = "http://127.0.0.1:11434/v1";
const REMOTE_ADDRESS: &str = "https://openrouter.ai/api/v1";

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", default)]
#[ts(export)]
pub struct AssistantSettings {
    pub provider: Provider,
    pub local_address: String,
    pub local_model: String,
    pub remote_address: String,
    pub remote_model: String,
    pub language: String,
}

impl Default for AssistantSettings {
    fn default() -> Self {
        Self {
            provider: Provider::Local,
            local_address: String::from(LOCAL_ADDRESS),
            local_model: String::new(),
            remote_address: String::from(REMOTE_ADDRESS),
            remote_model: String::new(),
            language: String::from("English"),
        }
    }
}
