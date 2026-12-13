use basalt_model::{
    Author, AuthorIdentifier, Counts, Fragment, Language, Poll, Post, PostIdentifier, Preview,
};

use crate::date::{format_account_date, format_milliseconds};
use crate::entities::Entities;
use crate::media::parse_media;
use crate::poll::build_poll;
use crate::preview::build_preview;
use crate::text::{ORIGIN, fragments};
use crate::wire::tweet::{
    TweetResults, WireCounts, WireDetails, WireNote, WirePerspective, WireTweet,
};
use crate::wire::user::WireUser;

pub(crate) fn build_post(tweet: &WireTweet, includes_quote: bool) -> Option<Post> {
    let identifier = tweet.identifier.clone()?;
    let author = author_of(tweet)?;
    let details = tweet.details.as_ref()?;
    let quoted = tweet
        .quoted_tweet_results
        .as_ref()
        .filter(|_| includes_quote);
    let quote = quoted
        .and_then(TweetResults::tweet)
        .and_then(|quoted| build_post(quoted, false))
        .map(Box::new);
    let permalink = format!("{ORIGIN}/{}/status/{identifier}", author.handle);
    let legacy = tweet.legacy.as_ref();
    let perspectives = [
        tweet.perspective.as_ref(),
        legacy.map(|legacy| &legacy.perspective),
    ];
    let is_marked = |select: fn(&WirePerspective) -> bool| {
        perspectives
            .iter()
            .flatten()
            .any(|perspective| select(perspective))
    };
    Some(Post {
        identifier: PostIdentifier(identifier),
        author,
        created_at: details
            .created_at_ms
            .and_then(format_milliseconds)
            .unwrap_or_default(),
        text: text_of(tweet, details),
        media: parse_media(&tweet.media_entities),
        preview: preview_of(tweet),
        poll: poll_of(tweet),
        counts: counts_of(tweet),
        quote,
        is_quote_unavailable: quoted.is_some_and(|quoted| quoted.tweet().is_none()),
        permalink,
        language: legacy
            .and_then(|legacy| legacy.language.as_deref())
            .and_then(Language::name)
            .map(str::to_owned),
        is_sensitive: legacy.is_some_and(|legacy| legacy.is_sensitive),
        is_liked: is_marked(|perspective| perspective.is_liked),
        is_reposted: is_marked(|perspective| perspective.is_reposted),
        is_bookmarked: is_marked(|perspective| perspective.is_bookmarked),
    })
}

pub(crate) fn author_of(tweet: &WireTweet) -> Option<Author> {
    let user = tweet
        .core
        .as_ref()?
        .user_results
        .as_ref()?
        .result
        .as_ref()?;
    build_author(user)
}

pub(crate) fn build_author(user: &WireUser) -> Option<Author> {
    let core = user.core.as_ref()?;
    let handle = core.screen_name.clone()?;
    Some(Author {
        identifier: AuthorIdentifier(user.identifier.clone()?),
        name: core.name.clone().unwrap_or_else(|| handle.clone()),
        handle,
        avatar: user
            .avatar
            .as_ref()
            .and_then(|avatar| avatar.image_url.as_deref())
            .map(|address| address.replace("_normal.", "_200x200.")),
        is_verified: user
            .verification
            .as_ref()
            .is_some_and(|verification| verification.is_blue_verified),
        joined_at: core.created_at.as_deref().and_then(format_account_date),
    })
}

fn note_of(tweet: &WireTweet) -> Option<&WireNote> {
    tweet
        .note_tweet
        .as_ref()?
        .note_tweet_results
        .as_ref()?
        .result
        .as_ref()
}

fn poll_of(tweet: &WireTweet) -> Option<Poll> {
    build_poll(tweet.card.as_ref()?.0.as_ref()?.legacy.as_ref()?)
}

fn preview_of(tweet: &WireTweet) -> Option<Preview> {
    let card = tweet.card.as_ref()?.0.as_ref()?.legacy.as_ref()?;
    let noted = note_of(tweet)
        .and_then(|note| note.entity_set.as_ref())
        .map_or(&[][..], |set| &set.urls);
    build_preview(card, tweet.url_entities.iter().chain(noted))
}

fn text_of(tweet: &WireTweet, details: &WireDetails) -> Vec<Fragment> {
    if let Some(note) = note_of(tweet) {
        let entities = note
            .entity_set
            .as_ref()
            .map(|set| Entities {
                links: &set.urls,
                mentions: &set.user_mentions,
                tags: &set.hashtags,
                hidden: Vec::new(),
            })
            .unwrap_or_default();
        return fragments(&note.text, &entities, None);
    }
    let entities = Entities {
        links: &tweet.url_entities,
        mentions: &tweet.mention_entities,
        tags: &details.hashtag_entities,
        hidden: tweet
            .media_entities
            .iter()
            .filter_map(|media| media.indices)
            .collect(),
    };
    fragments(&details.full_text, &entities, details.display_text_range)
}

fn counts_of(tweet: &WireTweet) -> Counts {
    let counts = tweet.counts.as_ref();
    let count = |select: fn(&WireCounts) -> Option<u32>| counts.and_then(select).unwrap_or(0);
    Counts {
        replies: count(|counts| counts.reply_count),
        reposts: count(|counts| counts.retweet_count),
        quotes: count(|counts| counts.quote_count),
        likes: count(|counts| counts.favorite_count),
        bookmarks: count(|counts| counts.bookmark_count),
        views: tweet
            .views
            .as_ref()
            .and_then(|views| views.count.as_deref())
            .and_then(|count| count.parse().ok()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_author_avatar_uses_a_variant_large_enough_for_a_retina_row() {
        let user: WireUser = serde_json::from_value(serde_json::json!({
            "rest_id": "1",
            "core": { "screen_name": "reader", "name": "Reader" },
            "avatar": { "image_url": "https://media.example.org/reader_normal.jpg" }
        }))
        .unwrap();
        assert_eq!(
            build_author(&user).unwrap().avatar.as_deref(),
            Some("https://media.example.org/reader_200x200.jpg")
        );
    }

    fn tweet(legacy: serde_json::Value, quoted: serde_json::Value) -> WireTweet {
        serde_json::from_value(serde_json::json!({
            "rest_id": "1",
            "core": { "user_results": { "result": {
                "rest_id": "2",
                "core": { "screen_name": "reader", "name": "Reader" }
            } } },
            "details": { "full_text": "A post", "created_at_ms": 1_765_400_000_000_i64 },
            "legacy": legacy,
            "quoted_tweet_results": quoted
        }))
        .expect("a post")
    }

    #[test]
    fn a_quoted_post_the_site_withholds_is_reported_as_unavailable() {
        let post = build_post(
            &tweet(
                serde_json::json!({}),
                serde_json::json!({ "result": { "__typename": "TweetTombstone" } }),
            ),
            true,
        )
        .expect("a post");
        assert!(post.is_quote_unavailable);
        assert_eq!(post.quote, None);
    }

    #[test]
    fn a_post_that_quotes_nothing_reports_no_unavailable_quote() {
        let post = build_post(&tweet(serde_json::json!({}), serde_json::json!(null)), true)
            .expect("a post");
        assert!(!post.is_quote_unavailable);
    }

    #[test]
    fn a_quote_is_left_out_of_a_quoted_post_without_calling_it_unavailable() {
        let post = build_post(
            &tweet(
                serde_json::json!({}),
                serde_json::json!({ "result": { "__typename": "TweetTombstone" } }),
            ),
            false,
        )
        .expect("a post");
        assert!(!post.is_quote_unavailable);
    }

    #[test]
    fn the_language_and_the_warning_of_a_post_come_from_the_page() {
        let post = build_post(
            &tweet(
                serde_json::json!({ "lang": "ja", "possibly_sensitive": true }),
                serde_json::json!(null),
            ),
            true,
        )
        .expect("a post");
        assert_eq!(post.language.as_deref(), Some("Japanese"));
        assert!(post.is_sensitive);
    }

    #[test]
    fn a_post_the_page_says_nothing_about_is_neither_placed_nor_marked() {
        let post = build_post(&tweet(serde_json::json!({}), serde_json::json!(null)), true)
            .expect("a post");
        assert_eq!(post.language, None);
        assert!(!post.is_sensitive);
    }
}
