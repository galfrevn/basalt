use std::io::BufReader;
use std::sync::{Mutex, PoisonError};
use std::time::Instant;

use basalt_model::AssistantEvent;

use crate::chunk::{Chunk, Usage};
use crate::events::ServerEvents;
use crate::http::{Body, read_head, write_request};
use crate::{Abort, AssistantError, Completion, Connector, Request, Target, prompt};

#[derive(Debug, PartialEq, Eq)]
pub enum Ending {
    Finished,
    Stopped,
    Failed(AssistantError),
}

pub struct Assistant<C: Connector> {
    connector: C,
    current: Mutex<Option<Abort>>,
}

impl<C: Connector> Assistant<C> {
    pub fn new(connector: C) -> Self {
        Self {
            connector,
            current: Mutex::new(None),
        }
    }

    pub fn begin(&self) -> Abort {
        let abort = Abort::default();
        let previous = self
            .current
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .replace(abort.clone());
        if let Some(previous) = previous {
            previous.abort();
        }
        abort
    }

    pub fn cancel(&self) {
        let current = self
            .current
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .take();
        if let Some(current) = current {
            current.abort();
        }
    }

    pub fn run(
        &self,
        target: &Target,
        request: &Request,
        language: &str,
        abort: &Abort,
        sink: &mut dyn FnMut(AssistantEvent),
    ) -> Ending {
        let started = Instant::now();
        let operation = request.operation();
        let mut pieces = 0_usize;
        let mut forward = |text: String| {
            if !abort.is_aborted() {
                pieces += 1;
                sink(AssistantEvent::Text { text });
            }
        };
        let outcome = self.stream(target, request, language, abort, &mut forward);
        let elapsed = started.elapsed().as_millis();
        if abort.is_aborted() {
            log::info!("assistant {operation} stopped after {elapsed} ms");
            return Ending::Stopped;
        }
        match outcome {
            Ok(usage) => {
                match usage {
                    Some(usage) => log::info!(
                        "assistant {operation} finished in {elapsed} ms with {} prompt and {} \
                         completion tokens",
                        usage.prompt_tokens,
                        usage.completion_tokens
                    ),
                    None => log::info!(
                        "assistant {operation} finished in {elapsed} ms with {pieces} pieces"
                    ),
                }
                sink(AssistantEvent::Finished);
                Ending::Finished
            }
            Err(error) => {
                log::warn!("assistant {operation} failed after {elapsed} ms: {error}");
                sink(AssistantEvent::Failed {
                    failure: error.clone().into(),
                });
                Ending::Failed(error)
            }
        }
    }

    fn stream(
        &self,
        target: &Target,
        request: &Request,
        language: &str,
        abort: &Abort,
        forward: &mut dyn FnMut(String),
    ) -> Result<Option<Usage>, AssistantError> {
        let messages = prompt::messages(request, language);
        let body = serde_json::to_vec(&Completion::streamed(&target.model, &messages))
            .map_err(|_| AssistantError::Malformed)?;
        let mut wire = self.connector.connect(&target.endpoint, abort)?;
        write_request(&mut wire, &target.endpoint, target.secret.as_ref(), &body)
            .map_err(|error| AssistantError::connecting(&error))?;
        let mut reader = BufReader::new(wire);
        let head = read_head(&mut reader)?;
        if let Some(error) = AssistantError::status(head.status) {
            return Err(error);
        }
        let mut body = Body::new(reader, head.framing);
        let mut events = ServerEvents::default();
        let mut usage = None;
        let mut bytes = Vec::new();
        while body
            .next(&mut bytes)
            .map_err(|error| AssistantError::reading(&error))?
        {
            for data in events.push(&bytes)? {
                if data.trim() == "[DONE]" {
                    return Ok(usage);
                }
                let chunk: Chunk =
                    serde_json::from_str(&data).map_err(|_| AssistantError::Malformed)?;
                if chunk.error.is_some() {
                    return Err(AssistantError::Interrupted);
                }
                usage = chunk.usage.or(usage);
                let text = chunk.text();
                if !text.is_empty() {
                    forward(text);
                }
            }
            bytes.clear();
        }
        Ok(usage)
    }
}
