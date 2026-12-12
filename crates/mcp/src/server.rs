use std::io::{self, BufRead, Write};

use serde::{Deserialize, Serialize};
use serde_json::value::RawValue;

use crate::bridge::Bridge;
use crate::handshake::{Initialize, Initialized};
use crate::incoming::Incoming;
use crate::reply::{Failure, Reply};
use crate::tool::{CallResult, Definition, Tool};

#[derive(Serialize)]
#[serde(untagged)]
enum Success {
    Initialized(Initialized),
    Tools { tools: Vec<Definition> },
    Called(Box<CallResult>),
    Pong {},
}

#[derive(Deserialize)]
struct Call {
    name: String,
    #[serde(default)]
    arguments: Option<Box<RawValue>>,
}

pub fn serve(input: impl BufRead, mut output: impl Write, bridge: &Bridge) -> io::Result<()> {
    for line in input.split(b'\n') {
        let line = line?;
        let reply = match std::str::from_utf8(&line) {
            Ok(text) if text.trim().is_empty() => continue,
            Ok(text) => respond(text, bridge),
            Err(_) => Some(Reply::new(None, Err(Failure::parse()))),
        };
        if let Some(reply) = reply {
            serde_json::to_writer(&mut output, &reply)?;
            output.write_all(b"\n")?;
            output.flush()?;
        }
    }
    Ok(())
}

fn respond(text: &str, bridge: &Bridge) -> Option<Reply<Success>> {
    let incoming = match serde_json::from_str::<Incoming>(text) {
        Ok(incoming) => incoming,
        Err(failure) if failure.is_data() => {
            return Some(Reply::new(None, Err(Failure::invalid_request())));
        }
        Err(_) => return Some(Reply::new(None, Err(Failure::parse()))),
    };
    let (Some(identifier), Some(method)) = (incoming.identifier, incoming.method) else {
        return None;
    };
    if incoming.version != "2.0" {
        return Some(Reply::new(
            Some(identifier),
            Err(Failure::invalid_request()),
        ));
    }
    let parameters = incoming.parameters.as_deref().map_or("{}", RawValue::get);
    let outcome = match method.as_str() {
        "initialize" => serde_json::from_str::<Initialize>(parameters)
            .map(|request| Success::Initialized(request.answer()))
            .map_err(|_| Failure::invalid_parameters("initialize needs a protocolVersion")),
        "ping" => Ok(Success::Pong {}),
        "tools/list" => Ok(Success::Tools {
            tools: Tool::ALL.into_iter().map(Tool::definition).collect(),
        }),
        "tools/call" => call(parameters, bridge).map(|result| Success::Called(Box::new(result))),
        _ => Err(Failure::method_not_found()),
    };
    Some(Reply::new(Some(identifier), outcome))
}

fn call(parameters: &str, bridge: &Bridge) -> Result<CallResult, Failure> {
    let call = serde_json::from_str::<Call>(parameters)
        .map_err(|_| Failure::invalid_parameters("tools/call needs a tool name"))?;
    let tool = Tool::named(&call.name)
        .ok_or_else(|| Failure::invalid_parameters(format!("Unknown tool: {}", call.name)))?;
    let arguments = call.arguments.as_deref().map_or("{}", RawValue::get);
    Ok(tool.call(arguments, bridge))
}
