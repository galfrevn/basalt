use basalt_model::{Article, Block, Figure, Inline};

pub fn markdown(article: &Article) -> String {
    let mut sections = vec![format!("# {}", article.title)];
    let details: Vec<&str> = [
        article.byline.as_deref(),
        Some(article.site.as_str()),
        article.published.as_deref(),
    ]
    .into_iter()
    .flatten()
    .collect();
    sections.push(details.join(" · "));
    sections.extend(article.image.iter().map(figure));
    sections.extend(article.blocks.iter().map(block));
    sections.push(article.address.clone());
    let mut output = sections.join("\n\n");
    output.push('\n');
    output
}

fn block(block: &Block) -> String {
    match block {
        Block::Paragraph { inlines } => inline_text(inlines),
        Block::Heading { level, inlines } => {
            format!(
                "{} {}",
                "#".repeat(usize::from(*level)),
                inline_text(inlines)
            )
        }
        Block::List { is_ordered, items } => items
            .iter()
            .enumerate()
            .map(|(position, item)| {
                let marker = if *is_ordered {
                    format!("{}.", position + 1)
                } else {
                    String::from("-")
                };
                format!("{marker} {}", inline_text(item).replace('\n', " "))
            })
            .collect::<Vec<_>>()
            .join("\n"),
        Block::Quote { paragraphs } => paragraphs
            .iter()
            .map(|paragraph| {
                inline_text(paragraph)
                    .lines()
                    .map(|line| format!("> {line}"))
                    .collect::<Vec<_>>()
                    .join("\n")
            })
            .collect::<Vec<_>>()
            .join("\n>\n"),
        Block::Code { text } => {
            let fence = "`".repeat(longest_run(text, '`').max(2) + 1);
            format!("{fence}\n{text}\n{fence}")
        }
        Block::Figure(image) => figure(image),
    }
}

fn figure(figure: &Figure) -> String {
    format!(
        "![{}]({})",
        label(figure.description.as_deref().unwrap_or_default()),
        destination(&figure.source)
    )
}

fn inline_text(inlines: &[Inline]) -> String {
    inlines
        .iter()
        .map(|inline| match inline {
            Inline::Text { text } => text.clone(),
            Inline::Emphasis { text } => wrapped(text, "*"),
            Inline::Strong { text } => wrapped(text, "**"),
            Inline::Code { text } => {
                let fence = "`".repeat(longest_run(text, '`') + 1);
                let padding = if text.starts_with('`') || text.ends_with('`') {
                    " "
                } else {
                    ""
                };
                format!("{fence}{padding}{text}{padding}{fence}")
            }
            Inline::Link { text, target } => format!("[{}]({})", label(text), destination(target)),
        })
        .collect()
}

fn wrapped(text: &str, marker: &str) -> String {
    let trimmed = text.trim();
    if trimmed.is_empty() {
        return text.to_string();
    }
    let leading = &text[..text.len() - text.trim_start().len()];
    let trailing = &text[text.trim_end().len()..];
    format!("{leading}{marker}{trimmed}{marker}{trailing}")
}

fn label(text: &str) -> String {
    text.replace('\\', "\\\\")
        .replace('[', "\\[")
        .replace(']', "\\]")
}

fn destination(target: &str) -> String {
    let mut depth = 0_usize;
    for character in target.chars() {
        match character {
            '(' => depth += 1,
            ')' if depth == 0 => return format!("<{target}>"),
            ')' => depth -= 1,
            _ => {}
        }
    }
    if depth == 0 && !target.contains(' ') {
        target.to_string()
    } else {
        format!("<{target}>")
    }
}

fn longest_run(text: &str, wanted: char) -> usize {
    let mut longest = 0;
    let mut current = 0;
    for character in text.chars() {
        current = if character == wanted { current + 1 } else { 0 };
        longest = longest.max(current);
    }
    longest
}

#[cfg(test)]
mod tests {
    use super::*;

    fn text(text: &str) -> Inline {
        Inline::Text {
            text: text.to_string(),
        }
    }

    #[test]
    fn an_article_becomes_markdown_with_its_source() {
        let article = Article {
            address: String::from("https://journal.example.com/essays/quiet-tools"),
            title: String::from("The Case for Quiet Tools"),
            byline: Some(String::from("Mara Vale")),
            published: Some(String::from("2026-03-04")),
            site: String::from("Field Journal"),
            image: Some(Figure {
                source: String::from("https://journal.example.com/lead.jpg"),
                description: None,
                width: 1200,
                height: 630,
            }),
            blocks: vec![
                Block::Paragraph {
                    inlines: vec![
                        text("Read "),
                        Inline::Emphasis {
                            text: String::from("slowly "),
                        },
                        text("and "),
                        Inline::Strong {
                            text: String::from("well"),
                        },
                        text(", see "),
                        Inline::Link {
                            text: String::from("the [notes]"),
                            target: String::from("https://example.com/a_(b)"),
                        },
                        text(" or run "),
                        Inline::Code {
                            text: String::from("j"),
                        },
                        text("."),
                    ],
                },
                Block::Heading {
                    level: 3,
                    inlines: vec![text("Steps")],
                },
                Block::List {
                    is_ordered: true,
                    items: vec![vec![text("One")], vec![text("Two")]],
                },
                Block::Quote {
                    paragraphs: vec![vec![text("First")], vec![text("Second")]],
                },
                Block::Code {
                    text: String::from("let fence = \"```\";"),
                },
                Block::Figure(Figure {
                    source: String::from("https://journal.example.com/desk.jpg"),
                    description: Some(String::from("A desk")),
                    width: 1200,
                    height: 800,
                }),
            ],
            minutes: 1,
        };
        assert_eq!(
            markdown(&article),
            "# The Case for Quiet Tools\n\n\
             Mara Vale · Field Journal · 2026-03-04\n\n\
             ![](https://journal.example.com/lead.jpg)\n\n\
             Read *slowly* and **well**, see [the \\[notes\\]](https://example.com/a_(b)) or run `j`.\n\n\
             ### Steps\n\n\
             1. One\n2. Two\n\n\
             > First\n>\n> Second\n\n\
             ````\nlet fence = \"```\";\n````\n\n\
             ![A desk](https://journal.example.com/desk.jpg)\n\n\
             https://journal.example.com/essays/quiet-tools\n"
        );
    }
}
