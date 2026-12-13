use std::io::{self, BufRead, BufReader, Cursor, Read, Write};
use std::net::Shutdown;
use std::os::unix::net::UnixStream;
use std::sync::mpsc;
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};

use serde::Deserialize;

use basalt_model::{
    AssistantEvent, AssistantFailure, AssistantTask, Author, AuthorIdentifier, Counts, Fragment,
    HomeTab, Post, PostIdentifier,
};

use crate::{
    Abort, Assistant, AssistantError, Connector, Ending, Endpoint, Library, Request, Secret,
    Shutter, Target, Wire,
};

impl Shutter for UnixStream {
    fn shut(&self) {
        let _ = self.shutdown(Shutdown::Both);
    }
}

struct Scripted {
    response: Cursor<Vec<u8>>,
    written: Arc<Mutex<Vec<u8>>>,
}

impl Read for Scripted {
    fn read(&mut self, buffer: &mut [u8]) -> io::Result<usize> {
        self.response.read(buffer)
    }
}

impl Write for Scripted {
    fn write(&mut self, bytes: &[u8]) -> io::Result<usize> {
        self.written.lock().unwrap().extend_from_slice(bytes);
        Ok(bytes.len())
    }

    fn flush(&mut self) -> io::Result<()> {
        Ok(())
    }
}

struct Replay {
    response: Vec<u8>,
    written: Arc<Mutex<Vec<u8>>>,
}

impl Replay {
    fn new(response: &str) -> Self {
        Self {
            response: response.as_bytes().to_vec(),
            written: Arc::default(),
        }
    }
}

impl Connector for Replay {
    fn connect(&self, _: &Endpoint, _: &Abort) -> Result<Box<dyn Wire>, AssistantError> {
        Ok(Box::new(Scripted {
            response: Cursor::new(self.response.clone()),
            written: Arc::clone(&self.written),
        }))
    }
}

struct Down;

impl Connector for Down {
    fn connect(&self, _: &Endpoint, _: &Abort) -> Result<Box<dyn Wire>, AssistantError> {
        Err(AssistantError::Unreachable)
    }
}

struct Paired {
    servers: Mutex<mpsc::Sender<UnixStream>>,
}

impl Connector for Paired {
    fn connect(&self, _: &Endpoint, abort: &Abort) -> Result<Box<dyn Wire>, AssistantError> {
        let (client, server) = UnixStream::pair().unwrap();
        abort.attach(Box::new(client.try_clone().unwrap()));
        self.servers.lock().unwrap().send(server).unwrap();
        Ok(Box::new(client))
    }
}

fn post(identifier: &str, text: &str) -> Post {
    Post {
        identifier: PostIdentifier(identifier.into()),
        author: Author {
            identifier: AuthorIdentifier(identifier.into()),
            name: String::from("Writer"),
            handle: String::from("writer"),
            avatar: None,
            is_verified: false,
            joined_at: None,
        },
        created_at: String::from("2026-01-01T00:00:00Z"),
        text: vec![Fragment::Text { text: text.into() }],
        media: Vec::new(),
        preview: None,
        counts: Counts {
            replies: 0,
            reposts: 0,
            quotes: 0,
            likes: 0,
            bookmarks: 0,
            views: None,
        },
        quote: None,
        is_quote_unavailable: false,
        poll: None,
        language: None,
        is_sensitive: false,
        permalink: String::from("https://example.com/post"),
        is_liked: false,
        is_reposted: false,
        is_bookmarked: false,
    }
}

fn local() -> Target {
    Target {
        endpoint: Endpoint::local("http://127.0.0.1:11434/v1").unwrap(),
        model: String::from("small-model"),
        secret: None,
    }
}

fn translation() -> Request {
    Request::Translate {
        post: Box::new(post("1", "Hola")),
    }
}

fn chunked(events: &[&str]) -> String {
    let mut body = String::new();
    for event in events {
        let piece = format!("data: {event}\n\n");
        body.push_str(&format!("{:x}\r\n{piece}\r\n", piece.len()));
    }
    format!(
        "HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\nTransfer-Encoding: chunked\r\n\r\n\
         {body}0\r\n\r\n"
    )
}

fn collected(
    assistant: &Assistant<impl Connector>,
    target: &Target,
) -> (Ending, Vec<AssistantEvent>) {
    let mut events = Vec::new();
    let abort = assistant.begin();
    let ending = assistant.run(target, &translation(), "English", &abort, &mut |event| {
        events.push(event)
    });
    (ending, events)
}

#[test]
fn streamed_text_arrives_in_order_and_then_finishes() {
    let replay = Replay::new(&chunked(&[
        r#"{"choices":[{"delta":{"role":"assistant"}}]}"#,
        r#"{"choices":[{"delta":{"content":"Hel"}}]}"#,
        r#"{"choices":[{"delta":{"content":"lo"}}]}"#,
        r#"{"choices":[],"usage":{"prompt_tokens":9,"completion_tokens":2}}"#,
        "[DONE]",
        r#"{"choices":[{"delta":{"content":"after the end"}}]}"#,
    ]));
    let assistant = Assistant::new(replay);
    let (ending, events) = collected(&assistant, &local());
    assert_eq!(ending, Ending::Finished);
    assert_eq!(
        events,
        [
            AssistantEvent::Text { text: "Hel".into() },
            AssistantEvent::Text { text: "lo".into() },
            AssistantEvent::Finished,
        ]
    );
}

#[test]
fn the_request_body_is_a_streamed_chat_with_the_chosen_model() {
    let replay = Replay::new(&chunked(&["[DONE]"]));
    let written = Arc::clone(&replay.written);
    let assistant = Assistant::new(replay);
    collected(&assistant, &local());
    let request = String::from_utf8(written.lock().unwrap().clone()).unwrap();
    let (head, body) = request.split_once("\r\n\r\n").unwrap();
    assert!(head.starts_with("POST /v1/chat/completions HTTP/1.1"));
    assert!(!head.contains("Authorization"));
    let body: Sent = serde_json::from_str(body).unwrap();
    assert_eq!(body.model, "small-model");
    assert!(body.stream);
    assert!(body.stream_options.include_usage);
    let roles: Vec<&str> = body
        .messages
        .iter()
        .map(|message| message.role.as_str())
        .collect();
    assert_eq!(roles, ["system", "user"]);
    assert_eq!(body.messages[1].content, "Hola");
}

#[derive(Deserialize)]
struct Sent {
    model: String,
    stream: bool,
    stream_options: SentOptions,
    messages: Vec<SentMessage>,
}

#[derive(Deserialize)]
struct SentOptions {
    include_usage: bool,
}

#[derive(Deserialize)]
struct SentMessage {
    role: String,
    content: String,
}

#[test]
fn a_remote_request_carries_the_saved_key() {
    let replay = Replay::new(&chunked(&["[DONE]"]));
    let written = Arc::clone(&replay.written);
    let target = Target {
        endpoint: Endpoint::remote("https://router.example.com/api/v1").unwrap(),
        model: String::from("small-model"),
        secret: Some(Secret::new("fake-key").unwrap()),
    };
    collected(&Assistant::new(replay), &target);
    let request = String::from_utf8(written.lock().unwrap().clone()).unwrap();
    assert!(request.contains("\r\nAuthorization: Bearer fake-key\r\n"));
}

#[test]
fn refusals_from_the_provider_become_failures_the_reader_can_act_on() {
    for (status, failure) in [
        ("429 Too Many Requests", AssistantFailure::RateLimited),
        ("401 Unauthorized", AssistantFailure::Unauthorized),
        ("404 Not Found", AssistantFailure::Rejected { status: 404 }),
    ] {
        let assistant = Assistant::new(Replay::new(&format!(
            "HTTP/1.1 {status}\r\nContent-Length: 2\r\n\r\n{{}}"
        )));
        let (_, events) = collected(&assistant, &local());
        assert_eq!(events, [AssistantEvent::Failed { failure }]);
    }
}

#[test]
fn a_server_that_is_down_is_reported_as_unreachable() {
    let (ending, events) = collected(&Assistant::new(Down), &local());
    assert_eq!(ending, Ending::Failed(AssistantError::Unreachable));
    assert_eq!(
        events,
        [AssistantEvent::Failed {
            failure: AssistantFailure::Unreachable
        }]
    );
}

#[test]
fn an_error_inside_the_stream_interrupts_the_answer() {
    let assistant = Assistant::new(Replay::new(&chunked(&[
        r#"{"choices":[{"delta":{"content":"Partial"}}]}"#,
        r#"{"error":{"code":502,"message":"upstream failed"}}"#,
    ])));
    let (ending, events) = collected(&assistant, &local());
    assert_eq!(ending, Ending::Failed(AssistantError::Interrupted));
    assert_eq!(events.len(), 2);
}

#[test]
fn cancelling_closes_the_stream_at_once_and_sends_nothing_more() {
    let (servers, accepted) = mpsc::channel();
    let assistant = Arc::new(Assistant::new(Paired {
        servers: Mutex::new(servers),
    }));
    let (texts, received) = mpsc::channel();
    let running = Arc::clone(&assistant);
    let abort = assistant.begin();
    let run = thread::spawn(move || {
        let mut events = Vec::new();
        let ending = running.run(&local(), &translation(), "English", &abort, &mut |event| {
            texts.send(event.clone()).unwrap();
            events.push(event);
        });
        (ending, events)
    });
    let server: UnixStream = accepted.recv_timeout(Duration::from_secs(5)).unwrap();
    server
        .set_read_timeout(Some(Duration::from_secs(2)))
        .unwrap();
    let mut reader = BufReader::new(server.try_clone().unwrap());
    let mut line = String::new();
    while reader.read_line(&mut line).unwrap() > 0 && line != "\r\n" {
        line.clear();
    }
    let mut server = server;
    server
        .write_all(b"HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n")
        .unwrap();
    let piece = "data: {\"choices\":[{\"delta\":{\"content\":\"Hel\"}}]}\n\n";
    server
        .write_all(format!("{:x}\r\n{piece}\r\n", piece.len()).as_bytes())
        .unwrap();
    assert_eq!(
        received.recv_timeout(Duration::from_secs(5)).unwrap(),
        AssistantEvent::Text { text: "Hel".into() }
    );
    let cancelled = Instant::now();
    assistant.cancel();
    let (ending, events) = run.join().unwrap();
    assert!(cancelled.elapsed() < Duration::from_secs(2));
    assert_eq!(ending, Ending::Stopped);
    assert_eq!(events, [AssistantEvent::Text { text: "Hel".into() }]);
    let mut body = Vec::new();
    reader.read_to_end(&mut body).unwrap();
    assert!(body.starts_with(b"{"));
}

#[test]
fn starting_a_run_stops_the_one_before_it() {
    let assistant = Assistant::new(Down);
    let first = assistant.begin();
    let second = assistant.begin();
    assert!(first.is_aborted());
    assert!(!second.is_aborted());
    assistant.cancel();
    assert!(second.is_aborted());
}

#[test]
fn an_abort_before_connecting_closes_the_connection_as_soon_as_it_opens() {
    let abort = Abort::default();
    abort.abort();
    let (client, mut server) = UnixStream::pair().unwrap();
    abort.attach(Box::new(client.try_clone().unwrap()));
    let mut rest = Vec::new();
    assert_eq!(server.read_to_end(&mut rest).unwrap(), 0);
}

struct Shelf {
    posts: Vec<Post>,
    parent: Option<Post>,
}

impl Library for Shelf {
    fn post(&self, identifier: &PostIdentifier) -> Option<Post> {
        self.posts
            .iter()
            .find(|post| &post.identifier == identifier)
            .cloned()
    }

    fn parent(&self, _: &PostIdentifier) -> Option<Post> {
        self.parent.clone()
    }

    fn conversation(&self, identifier: &PostIdentifier) -> Vec<Post> {
        self.post(identifier).into_iter().collect()
    }

    fn missed(&self, _: HomeTab) -> Vec<Post> {
        Vec::new()
    }
}

#[test]
fn an_explanation_brings_the_post_it_replies_to() {
    let shelf = Shelf {
        posts: vec![post("2", "Reply")],
        parent: Some(post("1", "Question")),
    };
    let request = Request::resolve(
        &AssistantTask::Explain {
            post: PostIdentifier("2".into()),
        },
        &shelf,
    )
    .unwrap();
    assert_eq!(
        request,
        Request::Explain {
            post: Box::new(post("2", "Reply")),
            parent: Some(Box::new(post("1", "Question"))),
        }
    );
}

#[test]
fn a_task_about_posts_that_are_not_loaded_is_refused() {
    let shelf = Shelf {
        posts: Vec::new(),
        parent: None,
    };
    for task in [
        AssistantTask::Translate {
            post: PostIdentifier("9".into()),
        },
        AssistantTask::Summarize {
            post: PostIdentifier("9".into()),
        },
        AssistantTask::Missed {
            tab: HomeTab::Following,
        },
    ] {
        assert_eq!(
            Request::resolve(&task, &shelf),
            Err(AssistantError::NothingToRead)
        );
    }
}
