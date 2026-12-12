use basalt_model::{Block, Figure, Inline};
use dom_smoothie::dom_query::NodeRef;
use url::Url;

const DROPPED: &[&str] = &[
    "applet", "area", "aside", "audio", "base", "button", "canvas", "dialog", "embed", "form",
    "frame", "frameset", "head", "iframe", "input", "link", "map", "math", "meta", "nav",
    "noscript", "object", "option", "script", "select", "source", "style", "svg", "template",
    "textarea", "title", "track", "video",
];

const INLINE: &[&str] = &[
    "a", "abbr", "b", "bdi", "bdo", "big", "br", "cite", "code", "data", "del", "dfn", "em",
    "font", "i", "ins", "kbd", "label", "mark", "q", "s", "samp", "small", "span", "strike",
    "strong", "sub", "sup", "time", "tt", "u", "var", "wbr",
];

const MINIMUM_SIDE: u32 = 48;
const UNKNOWN_WIDTH: u32 = 1600;
const UNKNOWN_HEIGHT: u32 = 900;

pub fn blocks(root: &NodeRef) -> Vec<Block> {
    let mut builder = Builder::default();
    builder.children(root);
    builder.flush();
    builder.blocks
}

pub fn collapse(text: &str) -> String {
    let mut collapsed = String::with_capacity(text.len());
    let mut was_space = false;
    for character in text.chars() {
        if character.is_whitespace() && character != '\u{a0}' {
            if !was_space {
                collapsed.push(' ');
            }
            was_space = true;
        } else {
            collapsed.push(character);
            was_space = false;
        }
    }
    collapsed
}

pub fn plain(inlines: &[Inline]) -> String {
    inlines.iter().map(text_of).collect()
}

pub fn text_of(inline: &Inline) -> &str {
    match inline {
        Inline::Text { text }
        | Inline::Emphasis { text }
        | Inline::Strong { text }
        | Inline::Code { text }
        | Inline::Link { text, .. } => text,
    }
}

pub fn web_address(reference: &str, scheme_allowed: fn(&str) -> bool) -> Option<String> {
    Url::parse(reference.trim())
        .ok()
        .filter(|url| scheme_allowed(url.scheme()) && url.host_str().is_some())
        .map(String::from)
}

fn is_web_scheme(scheme: &str) -> bool {
    matches!(scheme, "http" | "https")
}

pub fn is_secure_scheme(scheme: &str) -> bool {
    scheme == "https"
}

#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
enum Style {
    Plain,
    Emphasis,
    Strong,
}

#[derive(Default)]
struct Builder {
    blocks: Vec<Block>,
    pending: Vec<Inline>,
    figures: Vec<Figure>,
}

impl Builder {
    fn children(&mut self, node: &NodeRef) {
        for child in node.children() {
            self.block(&child);
        }
    }

    fn block(&mut self, node: &NodeRef) {
        if node.is_text() {
            push_text(&mut self.pending, &node.text(), Style::Plain);
            return;
        }
        let Some(name) = element_name(node) else {
            return;
        };
        match name.as_str() {
            "p" => {
                self.flush();
                let inlines = self.inlines(node);
                self.paragraph(inlines);
            }
            "h1" | "h2" => self.heading(node, 2),
            "h3" => self.heading(node, 3),
            "h4" | "h5" | "h6" => self.heading(node, 4),
            "ul" | "ol" => {
                self.flush();
                let mut items = Vec::new();
                self.items(node, &mut items);
                if !items.is_empty() {
                    self.blocks.push(Block::List {
                        is_ordered: name == "ol",
                        items,
                    });
                }
                self.flush();
            }
            "blockquote" => {
                self.flush();
                self.quote(node);
                self.flush();
            }
            "pre" => {
                self.flush();
                let text = node.text();
                let text = text.trim_start_matches(['\n', '\r']).trim_end();
                if !text.trim().is_empty() {
                    self.blocks.push(Block::Code {
                        text: text.to_string(),
                    });
                }
            }
            "figure" | "picture" | "img" => {
                self.flush();
                self.figure(node);
                self.flush();
            }
            "table" => {
                self.flush();
                self.table(node);
            }
            "hr" => self.flush(),
            dropped if DROPPED.contains(&dropped) => {}
            inline if INLINE.contains(&inline) => {
                let mut pending = std::mem::take(&mut self.pending);
                self.inline(node, Style::Plain, &mut pending);
                self.pending = pending;
            }
            _ => {
                self.flush();
                self.children(node);
                self.flush();
            }
        }
    }

    fn flush(&mut self) {
        let pending = std::mem::take(&mut self.pending);
        self.paragraph(pending);
    }

    fn paragraph(&mut self, inlines: Vec<Inline>) {
        let inlines = tidy(inlines);
        if !inlines.is_empty() {
            self.blocks.push(Block::Paragraph { inlines });
        }
        let figures = std::mem::take(&mut self.figures);
        self.blocks.extend(figures.into_iter().map(Block::Figure));
    }

    fn heading(&mut self, node: &NodeRef, level: u8) {
        self.flush();
        let inlines = tidy(self.inlines(node));
        if !inlines.is_empty() {
            self.blocks.push(Block::Heading { level, inlines });
        }
        self.flush();
    }

    fn items(&mut self, list: &NodeRef, items: &mut Vec<Vec<Inline>>) {
        for item in list.element_children() {
            if element_name(&item).as_deref() != Some("li") {
                continue;
            }
            let mut inlines = Vec::new();
            let mut nested = Vec::new();
            for child in item.children() {
                match element_name(&child).as_deref() {
                    Some("ul" | "ol") => nested.push(child),
                    _ => self.inline(&child, Style::Plain, &mut inlines),
                }
            }
            let inlines = tidy(inlines);
            if !inlines.is_empty() {
                items.push(inlines);
            }
            for list in nested {
                self.items(&list, items);
            }
        }
    }

    fn quote(&mut self, node: &NodeRef) {
        let mut inner = Builder::default();
        inner.children(node);
        inner.flush();
        let mut paragraphs = Vec::new();
        for block in inner.blocks {
            match block {
                Block::Paragraph { inlines } | Block::Heading { inlines, .. } => {
                    paragraphs.push(inlines)
                }
                Block::List { items, .. } => paragraphs.extend(items),
                Block::Quote {
                    paragraphs: nested, ..
                } => paragraphs.extend(nested),
                Block::Code { text } => paragraphs.push(vec![Inline::Code { text }]),
                Block::Figure(figure) => self.figures.push(figure),
            }
        }
        if !paragraphs.is_empty() {
            self.blocks.push(Block::Quote { paragraphs });
        }
    }

    fn table(&mut self, node: &NodeRef) {
        for row in node.find(&["tr"]) {
            let mut inlines = Vec::new();
            for cell in row.element_children() {
                if !matches!(element_name(&cell).as_deref(), Some("td" | "th")) {
                    continue;
                }
                let mut content = Vec::new();
                self.inline_children(&cell, Style::Plain, &mut content);
                let content = tidy(content);
                if content.is_empty() {
                    continue;
                }
                if !inlines.is_empty() {
                    inlines.push(Inline::Text {
                        text: String::from(" · "),
                    });
                }
                inlines.extend(content);
            }
            self.paragraph(inlines);
        }
    }

    fn figure(&mut self, node: &NodeRef) {
        let image = if element_name(node).as_deref() == Some("img") {
            Some(*node)
        } else {
            node.find(&["img"]).into_iter().next()
        };
        let Some(image) = image else {
            return;
        };
        let Some(source) = image
            .attr("src")
            .and_then(|source| web_address(&source, is_secure_scheme))
        else {
            return;
        };
        let caption = node
            .find(&["figcaption"])
            .first()
            .and_then(|caption| meaningful(&caption.text()));
        let description = caption.or_else(|| image.attr("alt").and_then(|alt| meaningful(&alt)));
        let (width, height) = match (dimension(&image, "width"), dimension(&image, "height")) {
            (Some(width), Some(height)) => (width, height),
            _ => (UNKNOWN_WIDTH, UNKNOWN_HEIGHT),
        };
        if width < MINIMUM_SIDE || height < MINIMUM_SIDE {
            return;
        }
        self.figures.push(Figure {
            source,
            description,
            width,
            height,
        });
    }

    fn inlines(&mut self, node: &NodeRef) -> Vec<Inline> {
        let mut inlines = Vec::new();
        self.inline_children(node, Style::Plain, &mut inlines);
        inlines
    }

    fn inline_children(&mut self, node: &NodeRef, style: Style, inlines: &mut Vec<Inline>) {
        for child in node.children() {
            self.inline(&child, style, inlines);
        }
    }

    fn inline(&mut self, node: &NodeRef, style: Style, inlines: &mut Vec<Inline>) {
        if node.is_text() {
            push_text(inlines, &node.text(), style);
            return;
        }
        let Some(name) = element_name(node) else {
            return;
        };
        match name.as_str() {
            "br" => inlines.push(line_break()),
            "a" => self.link(node, style, inlines),
            "em" | "i" | "cite" | "dfn" | "var" => {
                self.inline_children(node, style.max(Style::Emphasis), inlines)
            }
            "strong" | "b" => self.inline_children(node, Style::Strong, inlines),
            "code" | "kbd" | "samp" | "tt" => {
                let text = collapse(&node.text());
                if !text.trim().is_empty() {
                    inlines.push(Inline::Code { text });
                }
            }
            "img" | "picture" | "figure" => self.figure(node),
            dropped if DROPPED.contains(&dropped) => {}
            inline if INLINE.contains(&inline) => self.inline_children(node, style, inlines),
            _ => {
                inlines.push(line_break());
                self.inline_children(node, style, inlines);
                inlines.push(line_break());
            }
        }
    }

    fn link(&mut self, node: &NodeRef, style: Style, inlines: &mut Vec<Inline>) {
        let mut content = Vec::new();
        self.inline_children(node, style, &mut content);
        match node
            .attr("href")
            .and_then(|target| web_address(&target, is_web_scheme))
        {
            Some(target) => {
                let text = collapse(&plain(&content));
                if !text.trim().is_empty() {
                    inlines.push(Inline::Link { text, target });
                }
            }
            None => inlines.extend(content),
        }
    }
}

fn element_name(node: &NodeRef) -> Option<String> {
    if !node.is_element() || node.has_attr("hidden") {
        return None;
    }
    node.node_name().map(|name| name.to_ascii_lowercase())
}

fn meaningful(text: &str) -> Option<String> {
    let text = collapse(text).trim().to_string();
    (!text.is_empty()).then_some(text)
}

fn dimension(image: &NodeRef, attribute: &str) -> Option<u32> {
    image
        .attr(attribute)?
        .trim()
        .trim_end_matches("px")
        .parse::<u32>()
        .ok()
        .filter(|value| *value > 0)
}

fn line_break() -> Inline {
    Inline::Text {
        text: String::from("\n"),
    }
}

fn push_text(inlines: &mut Vec<Inline>, text: &str, style: Style) {
    let text = collapse(text);
    if text.is_empty() {
        return;
    }
    inlines.push(match style {
        Style::Plain => Inline::Text { text },
        Style::Emphasis => Inline::Emphasis { text },
        Style::Strong => Inline::Strong { text },
    });
}

fn text_mut(inline: &mut Inline) -> &mut String {
    match inline {
        Inline::Text { text }
        | Inline::Emphasis { text }
        | Inline::Strong { text }
        | Inline::Code { text }
        | Inline::Link { text, .. } => text,
    }
}

fn is_same_kind(first: &Inline, second: &Inline) -> bool {
    matches!(
        (first, second),
        (Inline::Text { .. }, Inline::Text { .. })
            | (Inline::Emphasis { .. }, Inline::Emphasis { .. })
            | (Inline::Strong { .. }, Inline::Strong { .. })
    )
}

fn trim_trailing_space(inlines: &mut Vec<Inline>) {
    while let Some(last) = inlines.last_mut() {
        let text = text_mut(last);
        let kept = text.trim_end_matches([' ', '\n']).len();
        text.truncate(kept);
        if !text.is_empty() {
            return;
        }
        inlines.pop();
    }
}

fn tidy(inlines: Vec<Inline>) -> Vec<Inline> {
    let mut tidied: Vec<Inline> = Vec::new();
    let mut previous = '\n';
    for mut inline in inlines {
        let source = std::mem::take(text_mut(&mut inline));
        let mut cleaned = String::with_capacity(source.len());
        for character in source.chars() {
            if character == ' ' && (previous == ' ' || previous == '\n') {
                continue;
            }
            if character == '\n' {
                if previous == '\n' {
                    continue;
                }
                if cleaned.ends_with(' ') {
                    cleaned.pop();
                } else if cleaned.is_empty() {
                    trim_trailing_space(&mut tidied);
                }
            }
            cleaned.push(character);
            previous = character;
        }
        if cleaned.is_empty() {
            continue;
        }
        *text_mut(&mut inline) = cleaned;
        match tidied.last_mut() {
            Some(last) if is_same_kind(last, &inline) => text_mut(last).push_str(text_of(&inline)),
            _ => tidied.push(inline),
        }
    }
    trim_trailing_space(&mut tidied);
    tidied
}

#[cfg(test)]
mod tests {
    use super::*;
    use dom_smoothie::dom_query::Document;

    fn converted(html: &str) -> Vec<Block> {
        let document = Document::from(html);
        let body = document.select("body");
        blocks(&body.nodes()[0])
    }

    fn text(text: &str) -> Inline {
        Inline::Text {
            text: text.to_string(),
        }
    }

    #[test]
    fn whitespace_is_collapsed_and_line_breaks_are_kept() {
        assert_eq!(
            converted("<p>  One\n\n  <em>two </em> three<br>  four  </p>"),
            vec![Block::Paragraph {
                inlines: vec![
                    text("One "),
                    Inline::Emphasis {
                        text: String::from("two "),
                    },
                    text("three\nfour"),
                ],
            }]
        );
    }

    #[test]
    fn an_image_inside_a_paragraph_follows_the_paragraph() {
        assert_eq!(
            converted(
                r#"<p>Before <img src="https://cdn.example.com/a.png" width="800" height="400" alt="A chart"> after</p>"#
            ),
            vec![
                Block::Paragraph {
                    inlines: vec![text("Before after")],
                },
                Block::Figure(Figure {
                    source: String::from("https://cdn.example.com/a.png"),
                    description: Some(String::from("A chart")),
                    width: 800,
                    height: 400,
                }),
            ]
        );
    }

    #[test]
    fn nested_list_items_follow_their_parent_item() {
        assert_eq!(
            converted("<ol><li>First<ul><li>Inner</li></ul></li><li>Second</li></ol>"),
            vec![Block::List {
                is_ordered: true,
                items: vec![
                    vec![text("First")],
                    vec![text("Inner")],
                    vec![text("Second")]
                ],
            }]
        );
    }

    #[test]
    fn loose_text_in_containers_becomes_paragraphs() {
        assert_eq!(
            converted("<div>Loose <b>text</b></div><div><span>Next</span></div>"),
            vec![
                Block::Paragraph {
                    inlines: vec![
                        text("Loose "),
                        Inline::Strong {
                            text: String::from("text"),
                        },
                    ],
                },
                Block::Paragraph {
                    inlines: vec![text("Next")],
                },
            ]
        );
    }
}
