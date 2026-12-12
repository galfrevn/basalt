use crate::ArticleError;
use crate::address::Address;
use crate::reply::Reply;

pub trait Network: Send + Sync {
    fn get(&self, address: &Address) -> Result<Reply, ArticleError>;
}
