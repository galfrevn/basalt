use std::io::{self, BufRead, Write};

use crate::{AssistantError, Endpoint, Secret};

const HEAD_LIMIT: usize = 64 * 1024;

pub fn write_request(
    wire: &mut dyn Write,
    endpoint: &Endpoint,
    secret: Option<&Secret>,
    body: &[u8],
) -> io::Result<()> {
    let mut head = format!(
        "POST {} HTTP/1.1\r\nHost: {}\r\nContent-Type: application/json\r\n\
         Accept: text/event-stream\r\nUser-Agent: Basalt\r\nConnection: close\r\n\
         Content-Length: {}\r\n",
        endpoint.completions(),
        endpoint.authority,
        body.len()
    );
    if let Some(secret) = secret {
        head.push_str("Authorization: Bearer ");
        head.push_str(secret.expose());
        head.push_str("\r\n");
    }
    head.push_str("\r\n");
    wire.write_all(head.as_bytes())?;
    wire.write_all(body)?;
    wire.flush()
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Framing {
    Chunked,
    Length(u64),
    Close,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Head {
    pub status: u16,
    pub framing: Framing,
}

pub fn read_head(reader: &mut dyn BufRead) -> Result<Head, AssistantError> {
    let mut head = Vec::new();
    loop {
        let start = head.len();
        let read = reader
            .read_until(b'\n', &mut head)
            .map_err(|error| AssistantError::reading(&error))?;
        if read == 0 || head.len() > HEAD_LIMIT {
            return Err(AssistantError::Malformed);
        }
        if matches!(&head[start..], b"\r\n" | b"\n") && start > 0 {
            break;
        }
    }
    let mut headers = [httparse::EMPTY_HEADER; 64];
    let mut response = httparse::Response::new(&mut headers);
    match response.parse(&head) {
        Ok(httparse::Status::Complete(_)) => {}
        _ => return Err(AssistantError::Malformed),
    }
    let status = response.code.ok_or(AssistantError::Malformed)?;
    let value = |name: &str| {
        response
            .headers
            .iter()
            .find(|header| header.name.eq_ignore_ascii_case(name))
            .and_then(|header| std::str::from_utf8(header.value).ok())
    };
    let framing = if value("transfer-encoding")
        .is_some_and(|encoding| encoding.to_ascii_lowercase().contains("chunked"))
    {
        Framing::Chunked
    } else if let Some(length) = value("content-length") {
        Framing::Length(
            length
                .trim()
                .parse()
                .map_err(|_| AssistantError::Malformed)?,
        )
    } else {
        Framing::Close
    };
    Ok(Head { status, framing })
}

enum State {
    Size,
    Data(u64),
    Boundary,
    Length(u64),
    Close,
    End,
}

pub struct Body<R> {
    reader: R,
    state: State,
}

impl<R: BufRead> Body<R> {
    pub fn new(reader: R, framing: Framing) -> Self {
        let state = match framing {
            Framing::Chunked => State::Size,
            Framing::Length(length) => State::Length(length),
            Framing::Close => State::Close,
        };
        Self { reader, state }
    }

    pub fn next(&mut self, output: &mut Vec<u8>) -> io::Result<bool> {
        loop {
            match self.state {
                State::End | State::Length(0) => {
                    self.state = State::End;
                    return Ok(false);
                }
                State::Size => {
                    let line = self.line()?;
                    let size = chunk_size(&line)?;
                    if size == 0 {
                        while !self.line()?.is_empty() {}
                        self.state = State::End;
                    } else {
                        self.state = State::Data(size);
                    }
                }
                State::Data(remaining) => {
                    let taken = self.take(remaining, output)?;
                    self.state = if taken == remaining {
                        State::Boundary
                    } else {
                        State::Data(remaining - taken)
                    };
                    return Ok(true);
                }
                State::Boundary => {
                    if !self.line()?.is_empty() {
                        return Err(io::Error::from(io::ErrorKind::InvalidData));
                    }
                    self.state = State::Size;
                }
                State::Length(remaining) => {
                    let taken = self.take(remaining, output)?;
                    self.state = State::Length(remaining - taken);
                    return Ok(true);
                }
                State::Close => {
                    let available = self.reader.fill_buf()?;
                    if available.is_empty() {
                        self.state = State::End;
                        return Ok(false);
                    }
                    output.extend_from_slice(available);
                    let count = available.len();
                    self.reader.consume(count);
                    return Ok(true);
                }
            }
        }
    }

    fn line(&mut self) -> io::Result<Vec<u8>> {
        let mut line = Vec::new();
        if self.reader.read_until(b'\n', &mut line)? == 0 {
            return Err(io::Error::from(io::ErrorKind::UnexpectedEof));
        }
        while matches!(line.last(), Some(b'\n' | b'\r')) {
            line.pop();
        }
        Ok(line)
    }

    fn take(&mut self, limit: u64, output: &mut Vec<u8>) -> io::Result<u64> {
        let available = self.reader.fill_buf()?;
        if available.is_empty() {
            return Err(io::Error::from(io::ErrorKind::UnexpectedEof));
        }
        let count = available
            .len()
            .min(usize::try_from(limit).unwrap_or(usize::MAX));
        output.extend_from_slice(&available[..count]);
        self.reader.consume(count);
        Ok(count as u64)
    }
}

fn chunk_size(line: &[u8]) -> io::Result<u64> {
    let text =
        std::str::from_utf8(line).map_err(|_| io::Error::from(io::ErrorKind::InvalidData))?;
    let digits = text.split(';').next().unwrap_or("").trim();
    u64::from_str_radix(digits, 16).map_err(|_| io::Error::from(io::ErrorKind::InvalidData))
}

#[cfg(test)]
mod tests {
    use std::io::{BufReader, Cursor, Read};

    use super::{Body, Framing, Head, read_head, write_request};
    use crate::{AssistantError, Endpoint, Secret};

    fn decoded(raw: &[u8], framing: Framing) -> std::io::Result<Vec<u8>> {
        let mut body = Body::new(
            BufReader::with_capacity(3, Cursor::new(raw.to_vec())),
            framing,
        );
        let mut all = Vec::new();
        while body.next(&mut all)? {}
        Ok(all)
    }

    #[test]
    fn a_request_names_the_completions_path_and_carries_the_key_only_when_given() {
        let endpoint = Endpoint::remote("https://router.example.com/api/v1/").unwrap();
        let secret = Secret::new("fake-key").unwrap();
        let mut written = Vec::new();
        write_request(&mut written, &endpoint, Some(&secret), b"{}").unwrap();
        let written = String::from_utf8(written).unwrap();
        assert!(written.starts_with("POST /api/v1/chat/completions HTTP/1.1\r\n"));
        assert!(written.contains("\r\nHost: router.example.com\r\n"));
        assert!(written.contains("\r\nContent-Length: 2\r\n"));
        assert!(written.contains("\r\nAuthorization: Bearer fake-key\r\n"));
        assert!(written.ends_with("\r\n\r\n{}"));
        let local = Endpoint::local("http://127.0.0.1:11434/v1").unwrap();
        let mut written = Vec::new();
        write_request(&mut written, &local, None, b"{}").unwrap();
        let written = String::from_utf8(written).unwrap();
        assert!(written.contains("\r\nHost: 127.0.0.1:11434\r\n"));
        assert!(!written.contains("Authorization"));
    }

    #[test]
    fn the_head_gives_the_status_and_how_the_body_ends() {
        let mut reader = Cursor::new(
            b"HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\nTransfer-Encoding: chunked\r\n\r\nrest"
                .to_vec(),
        );
        assert_eq!(
            read_head(&mut reader).unwrap(),
            Head {
                status: 200,
                framing: Framing::Chunked
            }
        );
        let mut rest = String::new();
        reader.read_to_string(&mut rest).unwrap();
        assert_eq!(rest, "rest");
        let mut reader =
            Cursor::new(b"HTTP/1.1 429 Too Many\r\nContent-Length: 5\r\n\r\n".to_vec());
        assert_eq!(
            read_head(&mut reader).unwrap(),
            Head {
                status: 429,
                framing: Framing::Length(5)
            }
        );
        let mut reader = Cursor::new(b"HTTP/1.1 200 OK\r\n".to_vec());
        assert_eq!(read_head(&mut reader), Err(AssistantError::Malformed));
    }

    #[test]
    fn a_chunked_body_is_decoded_across_small_reads() {
        let raw = b"5;name=value\r\nhello\r\n7\r\n, world\r\n0\r\nTrailer: yes\r\n\r\n";
        assert_eq!(decoded(raw, Framing::Chunked).unwrap(), b"hello, world");
    }

    #[test]
    fn a_body_that_ends_early_is_an_error() {
        assert!(decoded(b"a\r\nshort", Framing::Chunked).is_err());
        assert!(decoded(b"zz\r\n", Framing::Chunked).is_err());
        assert!(decoded(b"abc", Framing::Length(5)).is_err());
    }

    #[test]
    fn a_body_with_a_length_or_without_framing_is_read_to_its_end() {
        assert_eq!(decoded(b"abcdef", Framing::Length(4)).unwrap(), b"abcd");
        assert_eq!(decoded(b"abcdef", Framing::Close).unwrap(), b"abcdef");
    }
}
