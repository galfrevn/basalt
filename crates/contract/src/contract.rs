use basalt_model::{
    Author, AuthorIdentifier, Counts, Cursor, Entry, EntryIdentifier, Location, Page, Post,
    PostIdentifier, Site,
};

use crate::address::{self, locate, requested_cursor};
use crate::date::parse_created_at;
use crate::error::ContractError;
use crate::media::parse_media;
use crate::text::fragments;
use crate::wire::response::TimelineResponse;
use crate::wire::timeline::{WireEntry, WireEntryContent, WireItemContent};
use crate::wire::tweet::{TweetResult, TweetResults, WireTweet, WireUser};

pub struct Contract;

impl Site for Contract {
    type Error = ContractError;

    fn timeline(&self) -> &str {
        "https://x.com/home"
    }

    fn sign_in(&self) -> &str {
        "https://x.com/i/flow/login"
    }

    fn hook(&self) -> &str {
        include_str!("hook.js")
    }

    fn locate(&self, address: &str) -> Location {
        self::locate(address).unwrap_or(Location::Elsewhere)
    }

    fn read(&self, address: &str, body: &str) -> Result<Option<Page>, Self::Error> {
        if !address::is_timeline_operation(address) {
            return Ok(None);
        }

        let response: TimelineResponse = serde_json::from_str(body)?;

        let instructions = response
            .data
            .as_ref()
            .and_then(|data_field| data_field.home.as_ref())
            .and_then(|home_field| home_field.home_timeline_urt.as_ref())
            .map(|urt| &urt.instructions);

        let Some(instructions) = instructions else {
            return Ok(None);
        };

        let mut page = Page {
            requested: requested_cursor(address).map(Cursor),
            ..Default::default()
        };

        for value in instructions {
            let type_field = value.get("type").and_then(|json_value| json_value.as_str());

            match type_field {
                Some("TimelineAddEntries") => {
                    let Some(entries_array) =
                        value.get("entries").and_then(|entries| entries.as_array())
                    else {
                        continue;
                    };
                    for entry_value in entries_array {
                        let Ok(entry) = serde_json::from_value::<WireEntry>(entry_value.clone())
                        else {
                            continue;
                        };
                        if !place_cursor(&mut page, &entry) {
                            page.entries.extend(build_entries(&entry));
                        }
                    }
                }
                Some("TimelineReplaceEntry") => {
                    let Some(entry) = value.get("entry").and_then(|entry_json| {
                        serde_json::from_value::<WireEntry>(entry_json.clone()).ok()
                    }) else {
                        continue;
                    };
                    place_cursor(&mut page, &entry);
                }
                _ => {}
            }
        }

        Ok(Some(page))
    }
}

fn place_cursor(page: &mut Page, entry: &WireEntry) -> bool {
    let Some(cursor) = build_cursor(entry) else {
        return false;
    };
    match entry
        .content
        .as_ref()
        .and_then(content_cursor_type)
        .as_deref()
    {
        Some("Top") => page.top = Some(cursor),
        Some("Bottom") => page.bottom = Some(cursor),
        _ => {}
    }
    true
}

fn content_cursor_type(content: &WireEntryContent) -> Option<String> {
    match content {
        WireEntryContent::Cursor { cursor_type, .. } => Some(cursor_type.clone()),
        _ => None,
    }
}

fn build_entries(entry: &WireEntry) -> Vec<Entry> {
    match &entry.content {
        Some(WireEntryContent::Item { item_content }) => {
            let Some(item) = item_content.as_ref() else {
                return Vec::new();
            };
            let Some(tweet_results) = item.tweet_results.as_ref() else {
                return Vec::new();
            };
            match build_entry(&entry.entry_identifier, item, tweet_results) {
                Some(built) => vec![built],
                None => Vec::new(),
            }
        }
        Some(WireEntryContent::Module { items }) => {
            let mut entries = Vec::new();
            for module_item in items {
                let Some(inner) = &module_item.item else {
                    continue;
                };
                let Some(module_item_content) = &inner.item_content else {
                    continue;
                };
                let Some(tweet_results) = &module_item_content.tweet_results else {
                    continue;
                };
                if let Some(built) = build_entry(
                    &module_item.entry_identifier,
                    module_item_content,
                    tweet_results,
                ) {
                    entries.push(built);
                }
            }
            entries
        }
        _ => Vec::new(),
    }
}

fn build_entry(
    entry_identifier: &str,
    item_content: &WireItemContent,
    tweet_results: &TweetResults,
) -> Option<Entry> {
    let tweet_result = tweet_results.result.as_ref()?;
    let tweet = unwrap_tweet(tweet_result)?;

    let is_promoted =
        entry_identifier.starts_with("promoted-") || item_content.promoted_metadata.is_some();

    let outer_author = build_author_from_tweet(tweet);

    let (post, reposted_by) = if let Some(repost_result) = tweet
        .legacy
        .as_ref()
        .and_then(|legacy| legacy.reposted.as_ref())
        .and_then(|nested| nested.result.as_ref())
    {
        let original_tweet = unwrap_tweet(repost_result)?;
        (build_post(original_tweet, true)?, outer_author)
    } else {
        (build_post(tweet, true)?, None)
    };

    Some(Entry {
        identifier: EntryIdentifier(entry_identifier.to_string()),
        post,
        reposted_by,
        is_promoted,
    })
}

fn unwrap_tweet(result: &TweetResult) -> Option<&WireTweet> {
    match result {
        TweetResult::Tweet(tweet) | TweetResult::Limited { tweet } => Some(tweet),
        TweetResult::Unknown => None,
    }
}

fn build_author_from_tweet(tweet: &WireTweet) -> Option<Author> {
    let core = tweet.core.as_ref()?;
    let user_results = core.user_results.as_ref()?;
    let user = user_results.result.as_ref()?;
    build_author(user)
}

fn build_author(user: &WireUser) -> Option<Author> {
    let rest_identifier = user.rest_identifier.clone().or_else(|| {
        user.legacy
            .as_ref()
            .and_then(|legacy| legacy.screen_name.clone())
    })?;

    let name = user
        .core
        .as_ref()
        .and_then(|user_core| user_core.name.clone())
        .or_else(|| user.legacy.as_ref().and_then(|legacy| legacy.name.clone()))
        .unwrap_or_default();

    let handle = user
        .core
        .as_ref()
        .and_then(|user_core| user_core.screen_name.clone())
        .or_else(|| {
            user.legacy
                .as_ref()
                .and_then(|legacy| legacy.screen_name.clone())
        })
        .unwrap_or_default();

    let raw_avatar = user
        .avatar
        .as_ref()
        .and_then(|avatar_url| avatar_url.image_url.clone())
        .or_else(|| {
            user.legacy
                .as_ref()
                .and_then(|legacy| legacy.profile_image_url_https.clone())
        });

    let avatar = raw_avatar.map(|url| url.replace("_normal.", "_bigger."));

    let is_verified = user.is_blue_verified.unwrap_or(false);

    Some(Author {
        identifier: AuthorIdentifier(rest_identifier),
        name,
        handle,
        avatar,
        is_verified,
    })
}

fn build_post(tweet: &WireTweet, include_quote: bool) -> Option<Post> {
    let rest_identifier = tweet.rest_identifier.clone()?;

    let author = build_author_from_tweet(tweet)?;

    let legacy = tweet.legacy.as_ref();

    let created_at = legacy
        .and_then(|legacy_field| legacy_field.created_at.as_deref())
        .and_then(|raw| parse_created_at(raw).ok())
        .unwrap_or_default();

    let note = tweet
        .note_tweet
        .as_ref()
        .and_then(|note| note.note_tweet_results.as_ref())
        .and_then(|results| results.result.as_ref());
    let text = match note.and_then(|result| result.text.as_deref()) {
        Some(long_text) => fragments(
            long_text,
            note.and_then(|result| result.entity_set.as_ref()),
            None,
        ),
        None => fragments(
            legacy
                .and_then(|field| field.full_text.as_deref())
                .unwrap_or_default(),
            legacy.and_then(|field| field.entities.as_ref()),
            legacy.and_then(|field| field.display_text_range),
        ),
    };

    let media =
        parse_media(legacy.and_then(|legacy_field| legacy_field.extended_entities.as_ref()));

    let counts = Counts {
        replies: legacy
            .and_then(|legacy_field| legacy_field.reply_count)
            .unwrap_or(0),
        reposts: legacy
            .and_then(|legacy_field| legacy_field.retweet_count)
            .unwrap_or(0),
        quotes: legacy
            .and_then(|legacy_field| legacy_field.quote_count)
            .unwrap_or(0),
        likes: legacy
            .and_then(|legacy_field| legacy_field.favorite_count)
            .unwrap_or(0),
        bookmarks: legacy
            .and_then(|legacy_field| legacy_field.bookmark_count)
            .unwrap_or(0),
        views: tweet
            .views
            .as_ref()
            .and_then(|views| views.count.as_deref())
            .and_then(|count| count.parse::<u32>().ok()),
    };

    let quote = if include_quote {
        tweet
            .quoted
            .as_ref()
            .and_then(|nested| nested.result.as_ref())
            .and_then(|result| unwrap_tweet(result))
            .and_then(|quoted_tweet| build_post(quoted_tweet, false))
            .map(Box::new)
    } else {
        None
    };

    let permalink = format!("https://x.com/{}/status/{}", author.handle, rest_identifier);

    Some(Post {
        identifier: PostIdentifier(rest_identifier),
        author,
        created_at,
        text,
        media,
        counts,
        quote,
        permalink,
    })
}

fn build_cursor(entry: &WireEntry) -> Option<Cursor> {
    match &entry.content {
        Some(WireEntryContent::Cursor { value, .. }) => Some(Cursor(value.clone())),
        _ => None,
    }
}
