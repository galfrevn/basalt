use std::io::{Read, Write};
use std::net::TcpListener;
use std::path::Path;
use std::sync::Arc;
use std::thread;

use basalt_bridge::{AddressFile, Cache, Response, Server, SignedOut, Summary, Surface, Token};
use basalt_model::{Author, AuthorIdentifier, Counts, Fragment, Post, PostIdentifier};
use serde::Deserialize;
use serde::de::{DeserializeOwned, IgnoredAny};

use crate::bridge::Bridge;
use crate::incoming::RequestIdentifier;

#[derive(Debug, Deserialize)]
struct Envelope<Body> {
    #[serde(rename = "jsonrpc")]
    version: String,
    #[serde(rename = "id")]
    identifier: Option<RequestIdentifier>,
    result: Option<Body>,
    error: Option<ErrorBody>,
}

#[derive(Debug, Deserialize)]
struct ErrorBody {
    code: i32,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Initialized {
    protocol_version: String,
    capabilities: Capabilities,
    server_info: Identity,
}

#[derive(Debug, Deserialize)]
struct Capabilities {
    tools: IgnoredAny,
}

#[derive(Debug, Deserialize)]
struct Identity {
    name: String,
}

#[derive(Debug, Deserialize)]
struct Tools {
    tools: Vec<Definition>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Definition {
    name: String,
    input_schema: InputSchema,
    annotations: Annotations,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct InputSchema {
    #[serde(rename = "type")]
    kind: String,
    required: Vec<String>,
    additional_properties: bool,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Annotations {
    read_only_hint: bool,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Called<Structured> {
    content: Vec<Text>,
    structured_content: Option<Structured>,
    is_error: bool,
}

#[derive(Debug, Deserialize)]
struct Text {
    #[serde(rename = "type")]
    kind: String,
    text: String,
}

#[derive(Debug, Deserialize)]
struct Surfaces {
    surfaces: Vec<crate::summary::Summary>,
}

#[derive(Debug, Deserialize)]
struct Listed {
    total: usize,
    posts: Vec<crate::post::Post>,
}

#[derive(Debug, Deserialize)]
struct Thread {
    posts: Vec<crate::post::Post>,
}

#[derive(Debug, Deserialize)]
struct Reading {
    post: crate::post::Post,
    conversation: Vec<crate::post::Post>,
}

fn post(identifier: &str, text: &str) -> Post {
    Post {
        identifier: PostIdentifier(identifier.into()),
        author: Author {
            identifier: AuthorIdentifier("author".into()),
            name: "Reader".into(),
            handle: "reader".into(),
            avatar: None,
            is_verified: false,
            joined_at: None,
        },
        created_at: "2026-01-01T00:00:00Z".into(),
        text: vec![Fragment::Text { text: text.into() }],
        media: vec![],
        preview: None,
        counts: Counts::default(),
        quote: None,
        is_quote_unavailable: false,
        poll: None,
        language: None,
        is_sensitive: false,
        permalink: String::new(),
        is_liked: false,
        is_reposted: false,
        is_bookmarked: false,
    }
}

struct Cached;

impl Cache for Cached {
    fn feed(&self, surface: Surface) -> Result<Option<Response>, SignedOut> {
        Ok(match surface {
            Surface::Bookmarks => Some(Response::Feed(vec![
                post("1", "Hello world"),
                post("2", "a second post"),
            ])),
            Surface::HomeForYou => Some(Response::Feed(vec![
                post("2", "a second post"),
                post("3", "hello again"),
            ])),
            _ => None,
        })
    }

    fn post(&self, identifier: &PostIdentifier) -> Result<Option<Response>, SignedOut> {
        Ok(match identifier.0.as_str() {
            "1" => Some(Response::Post(Box::new(post("1", "Hello world")))),
            "2" => Some(Response::Conversation(vec![
                post("1", "Hello world"),
                post("2", "a second post"),
                post("3", "hello again"),
            ])),
            _ => None,
        })
    }

    fn thread(&self, identifier: &PostIdentifier) -> Result<Option<Response>, SignedOut> {
        Ok((identifier.0 == "2")
            .then(|| Response::Thread(vec![post("2", "first part"), post("4", "second part")])))
    }

    fn surfaces(&self) -> Result<Response, SignedOut> {
        Ok(Response::Surfaces(
            [
                Surface::Bookmarks,
                Surface::HomeForYou,
                Surface::Notifications,
            ]
            .into_iter()
            .map(|surface| Summary {
                surface,
                count: 2,
                updated_at: 0,
            })
            .collect(),
        ))
    }
}

struct Away;

impl Cache for Away {
    fn feed(&self, _: Surface) -> Result<Option<Response>, SignedOut> {
        Err(SignedOut)
    }

    fn post(&self, _: &PostIdentifier) -> Result<Option<Response>, SignedOut> {
        Err(SignedOut)
    }

    fn thread(&self, _: &PostIdentifier) -> Result<Option<Response>, SignedOut> {
        Err(SignedOut)
    }

    fn surfaces(&self) -> Result<Response, SignedOut> {
        Err(SignedOut)
    }
}

struct Running {
    folder: tempfile::TempDir,
    _server: Server,
    _address: AddressFile,
}

impl Running {
    fn bridge(&self) -> Bridge {
        Bridge::new(self.folder.path().to_path_buf())
    }
}

fn running(cache: impl Cache) -> Running {
    let folder = tempfile::tempdir().unwrap();
    let token = Token::open(folder.path()).unwrap();
    let server = Server::start(0, token.value().to_string(), Arc::new(cache)).unwrap();
    let address = AddressFile::publish(folder.path(), server.address()).unwrap();
    Running {
        folder,
        _server: server,
        _address: address,
    }
}

fn exchange(bridge: &Bridge, lines: &[&str]) -> Vec<String> {
    let input = lines.join("\n");
    let mut output = Vec::new();
    super::server::serve(input.as_bytes(), &mut output, bridge).unwrap();
    String::from_utf8(output)
        .unwrap()
        .lines()
        .map(String::from)
        .collect()
}

fn ask<Body: DeserializeOwned>(bridge: &Bridge, line: &str) -> Envelope<Body> {
    let replies = exchange(bridge, &[line]);
    assert_eq!(replies.len(), 1, "one reply per request");
    serde_json::from_str(&replies[0]).unwrap()
}

fn call<Structured: DeserializeOwned>(
    bridge: &Bridge,
    tool: &str,
    arguments: &str,
) -> Called<Structured> {
    let line = format!(
        "{{\"jsonrpc\":\"2.0\",\"id\":7,\"method\":\"tools/call\",\"params\":{{\"name\":\"{tool}\",\"arguments\":{arguments}}}}}"
    );
    let envelope = ask::<Called<Structured>>(bridge, &line);
    assert_eq!(envelope.identifier, Some(RequestIdentifier::Number(7)));
    envelope.result.expect("a tool call result")
}

fn failure(bridge: &Bridge, tool: &str, arguments: &str) -> String {
    let called = call::<IgnoredAny>(bridge, tool, arguments);
    assert!(called.is_error);
    assert!(called.structured_content.is_none());
    called.content[0].text.clone()
}

fn nowhere() -> Bridge {
    Bridge::new(Path::new("/nonexistent/basalt-mcp-test").to_path_buf())
}

#[test]
fn initialize_answers_with_the_requested_version_when_supported_and_the_latest_otherwise() {
    for (requested, expected) in [
        ("2025-06-18", "2025-06-18"),
        ("2024-11-05", "2024-11-05"),
        ("1999-01-01", "2025-11-25"),
    ] {
        let line = format!(
            "{{\"jsonrpc\":\"2.0\",\"id\":\"start\",\"method\":\"initialize\",\"params\":{{\"protocolVersion\":\"{requested}\",\"capabilities\":{{}},\"clientInfo\":{{\"name\":\"test\",\"version\":\"1\"}}}}}}"
        );
        let envelope = ask::<Initialized>(&nowhere(), &line);
        assert_eq!(envelope.version, "2.0");
        assert_eq!(
            envelope.identifier,
            Some(RequestIdentifier::Text("start".into()))
        );
        let initialized = envelope.result.unwrap();
        assert_eq!(initialized.protocol_version, expected);
        assert_eq!(initialized.server_info.name, "basalt");
        let _ = initialized.capabilities.tools;
    }
}

#[test]
fn notifications_responses_and_blank_lines_get_no_reply() {
    let replies = exchange(
        &nowhere(),
        &[
            "{\"jsonrpc\":\"2.0\",\"method\":\"notifications/initialized\"}",
            "",
            "{\"jsonrpc\":\"2.0\",\"method\":\"notifications/cancelled\",\"params\":{\"requestId\":1}}",
            "{\"jsonrpc\":\"2.0\",\"id\":4,\"result\":{}}",
            "{\"jsonrpc\":\"2.0\",\"id\":5,\"method\":\"ping\"}",
        ],
    );
    assert_eq!(replies, ["{\"jsonrpc\":\"2.0\",\"id\":5,\"result\":{}}"]);
}

#[test]
fn every_tool_is_listed_read_only_with_a_closed_object_schema() {
    let tools = ask::<Tools>(
        &nowhere(),
        "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"tools/list\",\"params\":{}}",
    )
    .result
    .unwrap()
    .tools;
    assert_eq!(
        tools
            .iter()
            .map(|tool| tool.name.as_str())
            .collect::<Vec<_>>(),
        [
            "list_surfaces",
            "read_feed",
            "read_post",
            "read_thread",
            "search_cached"
        ]
    );
    for tool in &tools {
        assert_eq!(tool.input_schema.kind, "object");
        assert!(!tool.input_schema.additional_properties);
        assert!(tool.annotations.read_only_hint);
    }
    assert_eq!(tools[1].input_schema.required, ["surface"]);
    assert_eq!(tools[2].input_schema.required, ["identifier"]);
    assert_eq!(tools[4].input_schema.required, ["text"]);
}

#[test]
fn malformed_lines_and_unknown_methods_get_json_rpc_errors() {
    let code = |line: &str| {
        let envelope = ask::<IgnoredAny>(&nowhere(), line);
        assert!(envelope.result.is_none());
        (envelope.identifier, envelope.error.unwrap().code)
    };
    assert_eq!(code("{not json"), (None, -32700));
    assert_eq!(code("[1, 2]"), (None, -32600));
    assert_eq!(code("{\"id\":1,\"method\":\"ping\"}"), (None, -32600));
    assert_eq!(
        code("{\"jsonrpc\":\"1.0\",\"id\":2,\"method\":\"ping\"}"),
        (Some(RequestIdentifier::Number(2)), -32600)
    );
    assert_eq!(
        code("{\"jsonrpc\":\"2.0\",\"id\":3,\"method\":\"server/discover\"}"),
        (Some(RequestIdentifier::Number(3)), -32601)
    );
    assert_eq!(
        code(
            "{\"jsonrpc\":\"2.0\",\"id\":4,\"method\":\"tools/call\",\"params\":{\"name\":\"post_reply\"}}"
        ),
        (Some(RequestIdentifier::Number(4)), -32602)
    );
    assert_eq!(
        code("{\"jsonrpc\":\"2.0\",\"id\":5,\"method\":\"initialize\",\"params\":{}}"),
        (Some(RequestIdentifier::Number(5)), -32602)
    );
}

#[test]
fn the_server_keeps_answering_after_invalid_utf8() {
    let mut input = b"\xff\xfe\n".to_vec();
    input.extend_from_slice(b"{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"ping\"}\n");
    let mut output = Vec::new();
    super::server::serve(input.as_slice(), &mut output, &nowhere()).unwrap();
    let output = String::from_utf8(output).unwrap();
    let lines = output.lines().collect::<Vec<_>>();
    assert_eq!(lines.len(), 2);
    assert!(lines[0].contains("-32700"));
    assert_eq!(lines[1], "{\"jsonrpc\":\"2.0\",\"id\":1,\"result\":{}}");
}

#[test]
fn invalid_arguments_are_tool_errors_the_model_can_correct() {
    let bridge = nowhere();
    for (tool, arguments, expected) in [
        ("read_feed", "{\"surface\":\"everything\"}", "home-for-you"),
        ("read_feed", "{}", "surface"),
        (
            "read_feed",
            "{\"surface\":\"bookmarks\",\"limit\":0}",
            "limit",
        ),
        (
            "read_feed",
            "{\"surface\":\"bookmarks\",\"limit\":101}",
            "limit",
        ),
        (
            "read_post",
            "{\"identifier\":\"../surfaces\"}",
            "identifier",
        ),
        (
            "read_thread",
            "{\"identifier\":\"1 HTTP/1.1\"}",
            "identifier",
        ),
        ("search_cached", "{\"text\":\"   \"}", "word"),
        ("list_surfaces", "{\"surface\":\"bookmarks\"}", "surface"),
    ] {
        let text = failure(&bridge, tool, arguments);
        assert!(text.starts_with("Invalid arguments"), "{tool} {arguments}");
        assert!(text.contains(expected), "{text}");
    }
}

#[test]
fn a_bridge_that_is_off_or_gone_is_reported_as_not_running() {
    let text = failure(&nowhere(), "list_surfaces", "{}");
    assert!(text.contains("not running"));
    let folder = tempfile::tempdir().unwrap();
    let _token = Token::open(folder.path()).unwrap();
    let gone = TcpListener::bind("127.0.0.1:0")
        .unwrap()
        .local_addr()
        .unwrap();
    let _address = AddressFile::publish(folder.path(), gone).unwrap();
    let bridge = Bridge::new(folder.path().to_path_buf());
    assert!(failure(&bridge, "read_feed", "{\"surface\":\"bookmarks\"}").contains("not running"));
}

#[test]
fn a_signed_out_session_is_a_tool_error_for_every_tool() {
    let running = running(Away);
    let bridge = running.bridge();
    for (tool, arguments) in [
        ("list_surfaces", "{}"),
        ("read_feed", "{\"surface\":\"home-for-you\"}"),
        ("read_post", "{\"identifier\":\"1\"}"),
        ("read_thread", "{\"identifier\":\"1\"}"),
        ("search_cached", "{\"text\":\"hello\"}"),
    ] {
        assert!(failure(&bridge, tool, arguments).contains("signed out"));
    }
}

#[test]
fn a_token_the_bridge_no_longer_accepts_is_reported_as_refused() {
    let running = running(Cached);
    std::fs::write(running.folder.path().join("bridge-token"), "ab".repeat(32)).unwrap();
    assert!(failure(&running.bridge(), "list_surfaces", "{}").contains("refused"));
}

fn read_whole_request(stream: &mut std::net::TcpStream) {
    let mut received = Vec::new();
    let mut chunk = [0_u8; 1024];
    loop {
        let count = stream.read(&mut chunk).unwrap();
        if count == 0 {
            return;
        }
        received.extend_from_slice(&chunk[..count]);
        let text = String::from_utf8_lossy(&received);
        let Some(end) = text.find("\r\n\r\n") else {
            continue;
        };
        let length = text[..end]
            .lines()
            .find_map(|line| {
                let (name, value) = line.split_once(':')?;
                name.eq_ignore_ascii_case("content-length")
                    .then(|| value.trim().parse::<usize>().ok())
                    .flatten()
            })
            .unwrap_or(0);
        if received.len() >= end + 4 + length {
            return;
        }
    }
}

#[test]
fn an_unreadable_bridge_response_is_a_tool_error() {
    let folder = tempfile::tempdir().unwrap();
    let _token = Token::open(folder.path()).unwrap();
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let _address = AddressFile::publish(folder.path(), listener.local_addr().unwrap()).unwrap();
    let answering = thread::spawn(move || {
        let (mut stream, _) = listener.accept().unwrap();
        read_whole_request(&mut stream);
        stream
            .write_all(b"HTTP/1.1 200 OK\r\nContent-Length: 8\r\n\r\nnot json")
            .unwrap();
    });
    let bridge = Bridge::new(folder.path().to_path_buf());
    assert!(failure(&bridge, "list_surfaces", "{}").contains("does not understand"));
    answering.join().unwrap();
}

#[test]
fn surfaces_and_feeds_come_back_as_text_and_structured_content() {
    let running = running(Cached);
    let bridge = running.bridge();
    let listed = call::<Surfaces>(&bridge, "list_surfaces", "{}");
    assert!(!listed.is_error);
    assert_eq!(listed.content[0].kind, "text");
    assert!(listed.content[0].text.contains("- bookmarks: 2 posts"));
    let surfaces = listed.structured_content.unwrap().surfaces;
    assert_eq!(surfaces.len(), 3);
    assert_eq!(surfaces[0].surface, crate::surface::Surface::Bookmarks);
    let feed = call::<Listed>(
        &bridge,
        "read_feed",
        "{\"surface\":\"bookmarks\",\"limit\":1}",
    );
    let text = &feed.content[0].text;
    assert!(text.starts_with("1 of 2 cached posts in bookmarks."));
    assert!(text.contains("[1] Reader (@reader) · 2026-01-01T00:00:00Z\nHello world"));
    assert!(!text.contains("a second post"));
    let structured = feed.structured_content.unwrap();
    assert_eq!(structured.total, 2);
    assert_eq!(structured.posts.len(), 1);
    assert_eq!(structured.posts[0].text, "Hello world");
    assert!(
        failure(&bridge, "read_feed", "{\"surface\":\"notifications\"}").contains("not cached")
    );
}

#[test]
fn a_post_comes_back_alone_or_inside_its_cached_conversation() {
    let running = running(Cached);
    let bridge = running.bridge();
    let single = call::<Reading>(&bridge, "read_post", "{\"identifier\":\"1\"}");
    assert!(single.content[0].text.starts_with("[1] Reader"));
    let single = single.structured_content.unwrap();
    assert_eq!(single.post.identifier.0, "1");
    assert!(single.conversation.is_empty());
    let conversation = call::<Reading>(&bridge, "read_post", "{\"identifier\":\"2\"}");
    assert!(
        conversation.content[0]
            .text
            .starts_with("Conversation of 3 posts in reading order, including [2].")
    );
    let conversation = conversation.structured_content.unwrap();
    assert_eq!(conversation.post.text, "a second post");
    assert_eq!(
        conversation
            .conversation
            .iter()
            .map(|post| post.identifier.0.as_str())
            .collect::<Vec<_>>(),
        ["1", "2", "3"]
    );
    assert!(failure(&bridge, "read_post", "{\"identifier\":\"9\"}").contains("not cached"));
}

#[test]
fn a_thread_comes_back_in_reading_order_or_says_how_to_load_it() {
    let running = running(Cached);
    let bridge = running.bridge();
    let thread = call::<Thread>(&bridge, "read_thread", "{\"identifier\":\"2\"}");
    let text = &thread.content[0].text;
    assert!(text.starts_with("Author thread of 2 posts in reading order."));
    assert!(text.find("first part").unwrap() < text.find("second part").unwrap());
    assert_eq!(thread.structured_content.unwrap().posts.len(), 2);
    assert!(
        failure(&bridge, "read_thread", "{\"identifier\":\"1\"}")
            .contains("Open the post in Basalt")
    );
}

#[test]
fn search_matches_every_word_across_cached_feeds_once_per_post() {
    let running = running(Cached);
    let bridge = running.bridge();
    let found = call::<Listed>(&bridge, "search_cached", "{\"text\":\"HELLO\"}");
    assert!(
        found.content[0]
            .text
            .starts_with("2 of 2 cached posts match \"HELLO\".")
    );
    let found = found.structured_content.unwrap();
    assert_eq!(
        found
            .posts
            .iter()
            .map(|post| post.identifier.0.as_str())
            .collect::<Vec<_>>(),
        ["1", "3"]
    );
    let second = call::<Listed>(&bridge, "search_cached", "{\"text\":\"second @reader\"}");
    assert_eq!(second.structured_content.unwrap().posts.len(), 1);
    let limited = call::<Listed>(
        &bridge,
        "search_cached",
        "{\"text\":\"reader\",\"limit\":2}",
    );
    let limited = limited.structured_content.unwrap();
    assert_eq!((limited.total, limited.posts.len()), (3, 2));
    let none = call::<Listed>(&bridge, "search_cached", "{\"text\":\"absent\"}");
    assert_eq!(
        none.content[0].text,
        "0 of 0 cached posts match \"absent\"."
    );
}

#[test]
fn the_data_folder_is_the_one_the_app_writes_its_bridge_files_to() {
    let configuration = include_str!(concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/../../app/tauri.conf.json"
    ));
    assert!(configuration.contains(&format!("\"identifier\": \"{}\"", super::APPLICATION)));
}

#[test]
fn every_surface_name_is_one_the_bridge_accepts() {
    for surface in crate::surface::Surface::ALL {
        assert!(surface.name().parse::<Surface>().is_ok());
        let parsed: crate::surface::Surface =
            serde_json::from_str(&format!("\"{}\"", surface.name())).unwrap();
        assert_eq!(parsed, surface);
    }
}
