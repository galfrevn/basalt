use serde::{Deserialize, Serialize};

use crate::surface::Surface;

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Summary {
    pub surface: Surface,
    pub count: usize,
    pub updated_at: u64,
}
