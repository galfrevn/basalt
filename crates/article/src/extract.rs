use basalt_model::{Article, Block, Figure, Inline};
use dom_smoothie::Readability;
use time::format_description::well_known::Rfc3339;
use time::macros::format_description;
use time::{Date, OffsetDateTime};

use crate::ArticleError;
use crate::convert::{blocks, collapse, is_secure_scheme, plain, web_address};
use crate::fetch::Page;

const WORDS_PER_MINUTE: usize = 230;
const MINIMUM_WORDS: usize = 30;
const LEAD_WIDTH: u32 = 1200;
const LEAD_HEIGHT: u32 = 630;

pub fn extract(page: &Page) -> Result<Article, ArticleError> {
    let extracted = Readability::new(page.html.as_str(), Some(page.address.as_str()), None)
        .and_then(Readability::extract)
        .map_err(|_| ArticleError::Unreadable)?;
    let metadata = &extracted.metadata;
    let site = meaningful(metadata.site_name.as_deref())
        .unwrap_or_else(|| page.address.host().trim_start_matches("www.").to_string());
    let title = meaningful(Some(&metadata.title)).unwrap_or_else(|| site.clone());
    let mut blocks = blocks(&extracted.root());
    if let Some(Block::Heading { inlines, .. }) = blocks.first()
        && plain(inlines).trim().eq_ignore_ascii_case(&title)
    {
        blocks.remove(0);
    }
    let words = words(&blocks);
    if words < MINIMUM_WORDS {
        return Err(ArticleError::Unreadable);
    }
    let image = metadata
        .image
        .as_deref()
        .and_then(|reference| page.address.resolve(reference))
        .and_then(|source| web_address(source.as_str(), is_secure_scheme))
        .filter(|source| {
            !blocks
                .iter()
                .any(|block| matches!(block, Block::Figure(figure) if figure.source == *source))
        })
        .map(|source| Figure {
            source,
            description: None,
            width: LEAD_WIDTH,
            height: LEAD_HEIGHT,
        });
    let byline = meaningful(metadata.byline.as_deref()).filter(|byline| *byline != site);
    Ok(Article {
        address: page.address.as_str().to_string(),
        title,
        byline,
        published: metadata.published_time.as_deref().and_then(calendar_date),
        site,
        image,
        minutes: u32::try_from(words.div_ceil(WORDS_PER_MINUTE)).unwrap_or(u32::MAX),
        blocks,
    })
}

fn meaningful(text: Option<&str>) -> Option<String> {
    let text = collapse(text?).trim().to_string();
    (!text.is_empty()).then_some(text)
}

fn calendar_date(value: &str) -> Option<String> {
    let value = value.trim();
    let date = match OffsetDateTime::parse(value, &Rfc3339) {
        Ok(moment) => moment.date(),
        Err(_) => Date::parse(
            value.get(..10)?,
            format_description!("[year]-[month]-[day]"),
        )
        .ok()?,
    };
    date.format(format_description!("[year]-[month]-[day]"))
        .ok()
}

fn words(blocks: &[Block]) -> usize {
    let count = |inlines: &[Inline]| plain(inlines).split_whitespace().count();
    blocks
        .iter()
        .map(|block| match block {
            Block::Paragraph { inlines } | Block::Heading { inlines, .. } => count(inlines),
            Block::List { items, .. } => items.iter().map(|item| count(item)).sum(),
            Block::Quote { paragraphs } => {
                paragraphs.iter().map(|paragraph| count(paragraph)).sum()
            }
            Block::Code { text } => text.split_whitespace().count(),
            Block::Figure(_) => 0,
        })
        .sum()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::address::Address;

    const ESSAY: &str = include_str!("../../../fixtures/article/essay.html");
    const HOSTILE: &str = include_str!("../../../fixtures/article/hostile.html");
    const EMPTY: &str = include_str!("../../../fixtures/article/empty.html");

    fn read(html: &str) -> Result<Article, ArticleError> {
        extract(&Page {
            address: Address::parse("https://journal.example.com/essays/quiet-tools").unwrap(),
            html: html.to_string(),
        })
    }

    fn text(text: &str) -> Inline {
        Inline::Text {
            text: text.to_string(),
        }
    }

    #[test]
    fn an_essay_keeps_its_details_and_reading_time() {
        let article = read(ESSAY).unwrap();
        assert_eq!(article.title, "The Case for Quiet Tools");
        assert_eq!(article.byline.as_deref(), Some("Mara Vale"));
        assert_eq!(article.site, "Field Journal");
        assert_eq!(article.published.as_deref(), Some("2026-03-04"));
        assert_eq!(
            article.address,
            "https://journal.example.com/essays/quiet-tools"
        );
        assert_eq!(
            article.image,
            Some(Figure {
                source: String::from("https://journal.example.com/images/lead.jpg"),
                description: None,
                width: LEAD_WIDTH,
                height: LEAD_HEIGHT,
            })
        );
        assert_eq!(article.minutes, 2);
    }

    #[test]
    fn an_essay_body_becomes_typed_blocks_with_absolute_addresses() {
        let article = read(ESSAY).unwrap();
        assert_eq!(
            article.blocks.first(),
            Some(&Block::Paragraph {
                inlines: vec![
                    text("Most software asks for attention it has not earned. "),
                    Inline::Emphasis {
                        text: String::from("Quiet tools"),
                    },
                    text(
                        " do the opposite: they wait, they remember, and they get out of the way. A "
                    ),
                    Inline::Link {
                        text: String::from("recent survey"),
                        target: String::from("https://journal.example.com/notes/survey"),
                    },
                    text(" found that readers stay longer when nothing moves."),
                ],
            })
        );
        assert!(article.blocks.contains(&Block::Heading {
            level: 2,
            inlines: vec![text("What quiet means")],
        }));
        assert!(article.blocks.contains(&Block::List {
            is_ordered: false,
            items: vec![
                vec![text("No badges that count what you missed.")],
                vec![text("No motion unless you asked for it.")],
                vec![
                    text("Shortcuts for everything, like "),
                    Inline::Code {
                        text: String::from("j"),
                    },
                    text(" and "),
                    Inline::Code {
                        text: String::from("k"),
                    },
                    text("."),
                ],
            ],
        }));
        assert!(article.blocks.contains(&Block::Quote {
            paragraphs: vec![vec![text(
                "A tool should be a window, not a billboard. It should show you the world and then step aside."
            )]],
        }));
        assert!(article.blocks.contains(&Block::Code {
            text: String::from("fn read(post: &Post) {\n    show(post);\n}"),
        }));
        assert!(article.blocks.contains(&Block::Figure(Figure {
            source: String::from("https://journal.example.com/images/desk.jpg"),
            description: Some(String::from("A desk with a single lamp and a notebook.")),
            width: 1200,
            height: 800,
        })));
        let serialized = format!("{:?}", article.blocks);
        for absent in [
            "Subscribe",
            "Sign in",
            "Related stories",
            "tracker.gif",
            "http://insecure.example.com",
        ] {
            assert!(!serialized.contains(absent), "{absent}");
        }
    }

    #[test]
    fn hostile_markup_never_reaches_the_document() {
        let article = read(HOSTILE).unwrap();
        let serialized = format!("{article:?}");
        for absent in [
            "script",
            "stolen",
            "iframe",
            "javascript:",
            "vbscript:",
            "data:",
            "alert",
            "onclick",
            "onerror",
            "<",
        ] {
            assert!(!serialized.contains(absent), "{absent} in {serialized}");
        }
        let mut targets = Vec::new();
        for block in &article.blocks {
            if let Block::Paragraph { inlines } = block {
                for inline in inlines {
                    if let Inline::Link { target, .. } = inline {
                        targets.push(target.as_str());
                    }
                }
            }
        }
        assert_eq!(targets, vec!["https://safe.example.org/page"]);
        assert!(serialized.contains("click here"));
        assert!(
            article
                .blocks
                .iter()
                .all(|block| !matches!(block, Block::Figure(_)))
        );
    }

    #[test]
    fn a_page_without_an_article_is_unreadable() {
        assert_eq!(read(EMPTY).unwrap_err(), ArticleError::Unreadable);
    }

    #[test]
    fn publication_dates_keep_the_day_the_site_wrote() {
        assert_eq!(
            calendar_date("2026-03-04T23:30:00-05:00").as_deref(),
            Some("2026-03-04")
        );
        assert_eq!(
            calendar_date("2026-03-04T10:00:00.000+0000").as_deref(),
            Some("2026-03-04")
        );
        assert_eq!(calendar_date("March 4"), None);
    }
}
