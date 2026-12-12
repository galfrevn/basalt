use std::collections::HashSet;
use std::time::{SystemTime, UNIX_EPOCH};

use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};

use crate::bridge::{Bridge, BridgeError};
use crate::limit::Limit;
use crate::markdown;
use crate::post::{Post, Reading};
use crate::reference::PostReference;
use crate::schema::Schema;
use crate::search::Query;
use crate::summary::Summary;
use crate::surface::Surface;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Tool {
    ListSurfaces,
    ReadFeed,
    ReadPost,
    ReadThread,
    SearchCached,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Definition {
    name: &'static str,
    title: &'static str,
    description: &'static str,
    input_schema: Schema,
    annotations: Annotations,
}

#[derive(Serialize)]
struct Annotations {
    #[serde(rename = "readOnlyHint")]
    is_read_only: bool,
    #[serde(rename = "openWorldHint")]
    is_open_world: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CallResult {
    content: [Content; 1],
    #[serde(skip_serializing_if = "Option::is_none")]
    structured_content: Option<Structured>,
    is_error: bool,
}

#[derive(Serialize)]
struct Content {
    #[serde(rename = "type")]
    kind: &'static str,
    text: String,
}

#[derive(Serialize)]
#[serde(untagged)]
enum Structured {
    Surfaces {
        surfaces: Vec<Summary>,
    },
    Feed {
        surface: Surface,
        total: usize,
        posts: Vec<Post>,
    },
    Reading {
        post: Post,
        conversation: Vec<Post>,
    },
    Thread {
        posts: Vec<Post>,
    },
    Search {
        text: String,
        total: usize,
        posts: Vec<Post>,
    },
}

struct Answer {
    text: String,
    structured: Structured,
}

#[derive(Debug, thiserror::Error)]
enum Failure {
    #[error("Invalid arguments: {0}")]
    Arguments(serde_json::Error),
    #[error(transparent)]
    Bridge(#[from] BridgeError),
    #[error("{0}")]
    Missing(&'static str),
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Nothing {}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct FeedArguments {
    surface: Surface,
    #[serde(default)]
    limit: Limit,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct PostArguments {
    identifier: PostReference,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct SearchArguments {
    text: Query,
    #[serde(default)]
    limit: Limit,
}

impl Tool {
    pub const ALL: [Self; 5] = [
        Self::ListSurfaces,
        Self::ReadFeed,
        Self::ReadPost,
        Self::ReadThread,
        Self::SearchCached,
    ];

    pub fn named(name: &str) -> Option<Self> {
        Self::ALL.into_iter().find(|tool| tool.name() == name)
    }

    pub fn name(self) -> &'static str {
        match self {
            Self::ListSurfaces => "list_surfaces",
            Self::ReadFeed => "read_feed",
            Self::ReadPost => "read_post",
            Self::ReadThread => "read_thread",
            Self::SearchCached => "search_cached",
        }
    }

    fn title(self) -> &'static str {
        match self {
            Self::ListSurfaces => "List cached feeds",
            Self::ReadFeed => "Read a cached feed",
            Self::ReadPost => "Read a cached post",
            Self::ReadThread => "Read an author thread",
            Self::SearchCached => "Search cached posts",
        }
    }

    fn description(self) -> &'static str {
        match self {
            Self::ListSurfaces => {
                "List the feeds Basalt has cached, with how many visible posts each holds and \
                 how long ago it was updated. Nothing is loaded from the site."
            }
            Self::ReadFeed => {
                "Read the posts of a feed Basalt has cached, in the order the reader sees them. \
                 Filtered posts are left out. Each post starts with its identifier in brackets."
            }
            Self::ReadPost => {
                "Read one cached post by its identifier. When Basalt has loaded its \
                 conversation, the whole conversation comes back in reading order: ancestors, \
                 the post, then replies."
            }
            Self::ReadThread => {
                "Read the thread its author wrote around a cached post, in reading order. It is \
                 available once the post's conversation was opened in Basalt."
            }
            Self::SearchCached => {
                "Find cached posts whose text, author name or handle contain every word of the \
                 query, ignoring case. Searches the feeds that list_surfaces reports."
            }
        }
    }

    fn input_schema(self) -> Schema {
        let limit = || Schema::Integer {
            description: "The most posts to return.",
            minimum: Limit::SMALLEST,
            maximum: Limit::LARGEST,
            default: Limit::USUAL,
        };
        let identifier =
            || Schema::text("The post identifier, shown in brackets before each post.");
        match self {
            Self::ListSurfaces => Schema::object([], &[]),
            Self::ReadFeed => Schema::object(
                [
                    (
                        "surface",
                        Schema::String {
                            description: "The cached feed to read.",
                            choices: Surface::ALL.map(Surface::name).to_vec(),
                            shortest: 1,
                        },
                    ),
                    ("limit", limit()),
                ],
                &["surface"],
            ),
            Self::ReadPost | Self::ReadThread => {
                Schema::object([("identifier", identifier())], &["identifier"])
            }
            Self::SearchCached => Schema::object(
                [
                    (
                        "text",
                        Schema::text(
                            "Words that must all appear in the post, its author or handle.",
                        ),
                    ),
                    ("limit", limit()),
                ],
                &["text"],
            ),
        }
    }

    pub fn definition(self) -> Definition {
        Definition {
            name: self.name(),
            title: self.title(),
            description: self.description(),
            input_schema: self.input_schema(),
            annotations: Annotations {
                is_read_only: true,
                is_open_world: false,
            },
        }
    }

    pub fn call(self, arguments: &str, bridge: &Bridge) -> CallResult {
        let outcome = match self {
            Self::ListSurfaces => parse::<Nothing>(arguments).and_then(|_| list_surfaces(bridge)),
            Self::ReadFeed => parse(arguments).and_then(|arguments| read_feed(bridge, arguments)),
            Self::ReadPost => parse(arguments).and_then(|arguments| read_post(bridge, arguments)),
            Self::ReadThread => {
                parse(arguments).and_then(|arguments| read_thread(bridge, arguments))
            }
            Self::SearchCached => {
                parse(arguments).and_then(|arguments| search_cached(bridge, arguments))
            }
        };
        match outcome {
            Ok(answer) => CallResult {
                content: [Content {
                    kind: "text",
                    text: answer.text,
                }],
                structured_content: Some(answer.structured),
                is_error: false,
            },
            Err(failure) => CallResult {
                content: [Content {
                    kind: "text",
                    text: failure.to_string(),
                }],
                structured_content: None,
                is_error: true,
            },
        }
    }
}

fn parse<Arguments: DeserializeOwned>(arguments: &str) -> Result<Arguments, Failure> {
    serde_json::from_str(arguments).map_err(Failure::Arguments)
}

fn missing(message: &'static str) -> impl Fn(BridgeError) -> Failure {
    move |failure| match failure {
        BridgeError::NotCached => Failure::Missing(message),
        other => Failure::Bridge(other),
    }
}

fn headed(heading: String, posts: &[Post]) -> String {
    if posts.is_empty() {
        heading
    } else {
        format!("{heading}\n\n{}", markdown::posts(posts))
    }
}

fn list_surfaces(bridge: &Bridge) -> Result<Answer, Failure> {
    let surfaces = bridge.surfaces()?;
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |elapsed| elapsed.as_secs());
    Ok(Answer {
        text: markdown::surfaces(&surfaces, now),
        structured: Structured::Surfaces { surfaces },
    })
}

fn read_feed(bridge: &Bridge, arguments: FeedArguments) -> Result<Answer, Failure> {
    let mut posts = bridge.feed(arguments.surface).map_err(missing(
        "That feed is not cached yet. Open it in Basalt first.",
    ))?;
    let total = posts.len();
    posts.truncate(arguments.limit.count());
    let heading = format!(
        "{} of {total} cached posts in {}.",
        posts.len(),
        arguments.surface.name()
    );
    Ok(Answer {
        text: headed(heading, &posts),
        structured: Structured::Feed {
            surface: arguments.surface,
            total,
            posts,
        },
    })
}

fn read_post(bridge: &Bridge, arguments: PostArguments) -> Result<Answer, Failure> {
    let reading = bridge.post(&arguments.identifier).map_err(missing(
        "That post is not cached. Open a feed or conversation that shows it in Basalt first.",
    ))?;
    match reading {
        Reading::Single(post) => Ok(Answer {
            text: markdown::post(&post),
            structured: Structured::Reading {
                post,
                conversation: Vec::new(),
            },
        }),
        Reading::Conversation(conversation) => {
            let post = conversation
                .iter()
                .find(|post| &post.identifier == arguments.identifier.identifier())
                .cloned()
                .ok_or(BridgeError::Unexpected)?;
            let heading = format!(
                "Conversation of {} posts in reading order, including [{}].",
                conversation.len(),
                post.identifier.0
            );
            Ok(Answer {
                text: headed(heading, &conversation),
                structured: Structured::Reading { post, conversation },
            })
        }
    }
}

fn read_thread(bridge: &Bridge, arguments: PostArguments) -> Result<Answer, Failure> {
    let posts = bridge.thread(&arguments.identifier).map_err(missing(
        "No author thread is cached for that post. Open the post in Basalt to load its \
         conversation; a thread needs at least two connected posts by its author.",
    ))?;
    let heading = format!("Author thread of {} posts in reading order.", posts.len());
    Ok(Answer {
        text: headed(heading, &posts),
        structured: Structured::Thread { posts },
    })
}

fn search_cached(bridge: &Bridge, arguments: SearchArguments) -> Result<Answer, Failure> {
    let mut seen = HashSet::new();
    let mut posts = Vec::new();
    for summary in bridge.surfaces()? {
        let feed = match bridge.feed(summary.surface) {
            Err(BridgeError::NotCached) => continue,
            other => other?,
        };
        posts.extend(
            feed.into_iter().filter(|post| {
                arguments.text.matches(post) && seen.insert(post.identifier.clone())
            }),
        );
    }
    let total = posts.len();
    posts.truncate(arguments.limit.count());
    let heading = format!(
        "{} of {total} cached posts match {:?}.",
        posts.len(),
        arguments.text.text()
    );
    Ok(Answer {
        text: headed(heading, &posts),
        structured: Structured::Search {
            text: arguments.text.text().to_string(),
            total,
            posts,
        },
    })
}
