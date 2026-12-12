use crate::Surface;

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Summary {
    pub surface: Surface,
    pub count: usize,
    pub updated_at: u64,
}
