#![deny(unused, dead_code)]

mod abort;
mod assistant;
mod chunk;
mod completion;
mod connector;
mod endpoint;
mod error;
mod events;
mod http;
mod keychain;
mod library;
mod message;
mod prompt;
mod request;
mod secret;
mod target;

pub use abort::{Abort, Shutter};
pub use assistant::{Assistant, Ending};
pub use connector::{Connector, Network, Wire};
pub use endpoint::Endpoint;
pub use error::AssistantError;
pub use keychain::{Keychain, SystemKeychain};
pub use library::Library;
pub use request::Request;
pub use secret::Secret;
pub use target::Target;

use completion::Completion;
use message::{Message, Role};

#[cfg(test)]
mod tests;
