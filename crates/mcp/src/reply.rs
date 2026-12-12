use serde::Serialize;

use crate::incoming::RequestIdentifier;

#[derive(Serialize)]
pub struct Reply<Success: Serialize> {
    #[serde(rename = "jsonrpc")]
    version: &'static str,
    #[serde(rename = "id")]
    identifier: Option<RequestIdentifier>,
    #[serde(flatten)]
    outcome: Outcome<Success>,
}

#[derive(Serialize)]
enum Outcome<Success: Serialize> {
    #[serde(rename = "result")]
    Success(Success),
    #[serde(rename = "error")]
    Failure(Failure),
}

#[derive(Debug, Serialize)]
pub struct Failure {
    code: i32,
    message: String,
}

impl<Success: Serialize> Reply<Success> {
    pub fn new(identifier: Option<RequestIdentifier>, outcome: Result<Success, Failure>) -> Self {
        Self {
            version: "2.0",
            identifier,
            outcome: match outcome {
                Ok(success) => Outcome::Success(success),
                Err(failure) => Outcome::Failure(failure),
            },
        }
    }
}

impl Failure {
    pub fn parse() -> Self {
        Self::new(-32700, "Parse error")
    }

    pub fn invalid_request() -> Self {
        Self::new(-32600, "Invalid request")
    }

    pub fn method_not_found() -> Self {
        Self::new(-32601, "Method not found")
    }

    pub fn invalid_parameters(message: impl Into<String>) -> Self {
        Self::new(-32602, message)
    }

    fn new(code: i32, message: impl Into<String>) -> Self {
        Self {
            code,
            message: message.into(),
        }
    }
}
