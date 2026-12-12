use crate::AssistantError;

const LINE_LIMIT: usize = 1 << 20;

#[derive(Debug, Default)]
pub struct ServerEvents {
    line: Vec<u8>,
    data: Option<String>,
}

impl ServerEvents {
    pub fn push(&mut self, bytes: &[u8]) -> Result<Vec<String>, AssistantError> {
        let mut events = Vec::new();
        for &byte in bytes {
            if byte != b'\n' {
                if self.line.len() >= LINE_LIMIT {
                    return Err(AssistantError::Malformed);
                }
                self.line.push(byte);
                continue;
            }
            if self.line.last() == Some(&b'\r') {
                self.line.pop();
            }
            let line = String::from_utf8_lossy(&self.line).into_owned();
            self.line.clear();
            if let Some(event) = self.read(&line) {
                events.push(event);
            }
        }
        Ok(events)
    }

    fn read(&mut self, line: &str) -> Option<String> {
        if line.is_empty() {
            return self.data.take();
        }
        if line.starts_with(':') {
            return None;
        }
        let (field, value) = match line.split_once(':') {
            Some((field, value)) => (field, value.strip_prefix(' ').unwrap_or(value)),
            None => (line, ""),
        };
        if field == "data" {
            match &mut self.data {
                Some(data) => {
                    data.push('\n');
                    data.push_str(value);
                }
                None => self.data = Some(value.to_string()),
            }
        }
        None
    }
}

#[cfg(test)]
mod tests {
    use super::ServerEvents;
    use crate::AssistantError;

    #[test]
    fn events_end_at_a_blank_line_whatever_the_line_ending() {
        let mut parser = ServerEvents::default();
        let events = parser
            .push(b"data: first\n\ndata: second\r\n\r\ndata:third\n\n")
            .unwrap();
        assert_eq!(events, ["first", "second", "third"]);
    }

    #[test]
    fn an_event_split_across_reads_and_inside_a_character_is_rebuilt() {
        let mut parser = ServerEvents::default();
        let bytes = "data: {\"content\":\"caf\u{e9}\"}\n\n".as_bytes();
        let split = bytes.iter().position(|&byte| byte == 0xc3).unwrap() + 1;
        assert!(parser.push(&bytes[..4]).unwrap().is_empty());
        assert!(parser.push(&bytes[4..split]).unwrap().is_empty());
        assert_eq!(
            parser.push(&bytes[split..]).unwrap(),
            ["{\"content\":\"caf\u{e9}\"}"]
        );
    }

    #[test]
    fn comments_and_other_fields_are_ignored_and_data_lines_are_joined() {
        let mut parser = ServerEvents::default();
        let events = parser
            .push(b": keep alive\nevent: message\nid: 7\nretry: 10\ndata: one\ndata: two\n\n\n")
            .unwrap();
        assert_eq!(events, ["one\ntwo"]);
    }

    #[test]
    fn an_event_without_its_blank_line_is_not_dispatched() {
        let mut parser = ServerEvents::default();
        assert!(parser.push(b"data: [DONE]\n").unwrap().is_empty());
        assert_eq!(parser.push(b"\n").unwrap(), ["[DONE]"]);
    }

    #[test]
    fn an_endless_line_is_refused() {
        let mut parser = ServerEvents::default();
        let endless = vec![b'a'; (1 << 20) + 1];
        assert_eq!(parser.push(&endless), Err(AssistantError::Malformed));
    }
}
