use std::io::Read;

pub struct Reply {
    pub status: u16,
    pub location: Option<String>,
    pub content_type: Option<String>,
    pub body: Box<dyn Read + Send>,
}
