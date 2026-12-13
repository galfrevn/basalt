#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Signal {
    Viewer { handle: String },
    Connection { is_online: bool },
    Unread { count: u32 },
}
