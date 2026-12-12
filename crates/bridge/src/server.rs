use std::io::{self, Read, Write};
use std::net::{Ipv4Addr, SocketAddr, TcpListener, TcpStream};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, RwLock};
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant};

#[derive(Debug, thiserror::Error)]
#[error("no signed-in session")]
pub struct SignedOut;

pub trait Cache: Send + Sync + 'static {
    fn feed(&self, surface: crate::Surface) -> Result<Option<crate::Response>, SignedOut>;
    fn post(
        &self,
        identifier: &basalt_model::PostIdentifier,
    ) -> Result<Option<crate::Response>, SignedOut>;
    fn thread(
        &self,
        identifier: &basalt_model::PostIdentifier,
    ) -> Result<Option<crate::Response>, SignedOut>;
    fn surfaces(&self) -> Result<crate::Response, SignedOut>;
}

pub struct Server {
    address: SocketAddr,
    stopping: Arc<AtomicBool>,
    token: Arc<RwLock<String>>,
    worker: Option<JoinHandle<()>>,
}

impl Server {
    pub fn start(port: u16, token: String, cache: Arc<dyn Cache>) -> io::Result<Self> {
        let listener = bind(port)?;
        let address = listener.local_addr()?;
        listener.set_nonblocking(true)?;
        let stopping = Arc::new(AtomicBool::new(false));
        let token = Arc::new(RwLock::new(token));
        let worker = {
            let stopping = Arc::clone(&stopping);
            let token = Arc::clone(&token);
            thread::spawn(move || {
                accept_until_stopped(
                    &stopping,
                    || {
                        let (stream, _) = listener.accept()?;
                        stream.set_nonblocking(false)?;
                        serve(stream, address.port(), &token, &*cache);
                        Ok(())
                    },
                    || thread::sleep(Duration::from_millis(20)),
                );
            })
        };
        Ok(Self {
            address,
            stopping,
            token,
            worker: Some(worker),
        })
    }

    pub fn address(&self) -> SocketAddr {
        self.address
    }

    pub fn set_token(&self, token: String) {
        *self
            .token
            .write()
            .unwrap_or_else(|failure| failure.into_inner()) = token;
    }
}

fn accept_until_stopped(
    stopping: &AtomicBool,
    mut accept: impl FnMut() -> io::Result<()>,
    mut backoff: impl FnMut(),
) {
    while !stopping.load(Ordering::Acquire) {
        if let Err(failure) = accept() {
            if failure.kind() != io::ErrorKind::WouldBlock {
                log::warn!("bridge accept failed");
            }
            backoff();
        }
    }
}

impl Drop for Server {
    fn drop(&mut self) {
        self.stopping.store(true, Ordering::Release);
        if let Some(worker) = self.worker.take() {
            let _ = worker.join();
        }
    }
}

fn bind(port: u16) -> io::Result<TcpListener> {
    bind_with(port, |candidate| {
        TcpListener::bind((Ipv4Addr::LOCALHOST, candidate))
    })
}

fn bind_with<Listener>(
    port: u16,
    mut attempt: impl FnMut(u16) -> io::Result<Listener>,
) -> io::Result<Listener> {
    for candidate in port..=u16::MAX {
        match attempt(candidate) {
            Ok(listener) => return Ok(listener),
            Err(failure) if failure.kind() == io::ErrorKind::AddrInUse => continue,
            Err(failure) => return Err(failure),
        }
    }
    Err(io::Error::new(
        io::ErrorKind::AddrInUse,
        "no available port",
    ))
}

fn serve(mut stream: TcpStream, port: u16, token: &RwLock<String>, cache: &dyn Cache) {
    let started = Instant::now();
    let _ = stream.set_read_timeout(Some(Duration::from_millis(250)));
    let _ = stream.set_write_timeout(Some(Duration::from_millis(250)));
    let mut buffer = [0_u8; 16384];
    let mut length = 0;
    let outcome = loop {
        if length == buffer.len() || started.elapsed() >= Duration::from_secs(1) {
            break (400, String::new());
        }
        match stream.read(&mut buffer[length..]) {
            Ok(0) | Err(_) => return,
            Ok(count) => length += count,
        }
        let mut headers = [httparse::EMPTY_HEADER; 32];
        let mut parsed = httparse::Request::new(&mut headers);
        match parsed.parse(&buffer[..length]) {
            Ok(httparse::Status::Partial) => continue,
            Err(_) => break (400, String::new()),
            Ok(httparse::Status::Complete(_)) => {
                let headers = parsed
                    .headers
                    .iter()
                    .map(|header| (header.name, std::str::from_utf8(header.value).unwrap_or("")))
                    .collect::<Vec<_>>();
                let token = token.read().unwrap_or_else(|failure| failure.into_inner());
                break request(
                    parsed.method.unwrap_or(""),
                    parsed.path.unwrap_or(""),
                    &headers,
                    port,
                    &token,
                    cache,
                );
            }
        }
    };
    let reason = match outcome.0 {
        200 => "OK",
        400 => "Bad Request",
        401 => "Unauthorized",
        403 => "Forbidden",
        405 => "Method Not Allowed",
        500 => "Internal Server Error",
        503 => "Service Unavailable",
        _ => "Not Found",
    };
    let response = format!(
        "HTTP/1.1 {} {}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\nCache-Control: no-store\r\n\r\n{}",
        outcome.0,
        reason,
        outcome.1.len(),
        outcome.1
    );
    let _ = stream.write_all(response.as_bytes());
    log::info!(
        "bridge request status={} elapsed_ms={}",
        outcome.0,
        started.elapsed().as_millis()
    );
}

pub(crate) fn request(
    method: &str,
    path: &str,
    headers: &[(&str, &str)],
    port: u16,
    token: &str,
    cache: &dyn Cache,
) -> (u16, String) {
    let hosts = headers
        .iter()
        .filter(|(name, _)| name.eq_ignore_ascii_case("host"))
        .map(|(_, value)| *value)
        .collect::<Vec<_>>();
    let local = format!("127.0.0.1:{port}");
    let localhost = format!("localhost:{port}");
    if hosts.len() != 1
        || (hosts[0] != local && hosts[0] != localhost)
        || headers
            .iter()
            .any(|(name, _)| name.eq_ignore_ascii_case("origin"))
    {
        return (403, String::new());
    }
    let authorizations = headers
        .iter()
        .filter(|(name, _)| name.eq_ignore_ascii_case("authorization"))
        .map(|(_, value)| *value)
        .collect::<Vec<_>>();
    if authorizations.len() != 1 || !is_same_secret(authorizations[0], &format!("Bearer {token}")) {
        return (401, String::new());
    }
    if method != "GET" {
        return (405, String::new());
    }
    let body = match crate::Request::try_from(path) {
        Ok(crate::Request::Surfaces) => cache.surfaces().map(Some),
        Ok(crate::Request::Feed(surface)) => cache.feed(surface),
        Ok(crate::Request::Post(identifier)) => cache.post(&identifier),
        Ok(crate::Request::Thread(identifier)) => cache.thread(&identifier),
        Err(()) => Ok(None),
    };
    match body {
        Ok(Some(body)) => match body.serialize() {
            Ok(body) => (200, body),
            Err(_) => (500, String::from("{\"error\":\"serialization failed\"}")),
        },
        Ok(None) => (404, String::new()),
        Err(SignedOut) => (503, String::from("{\"error\":\"not signed in\"}")),
    }
}

fn is_same_secret(offered: &str, expected: &str) -> bool {
    let (offered, expected) = (offered.as_bytes(), expected.as_bytes());
    let difference = offered.iter().zip(expected).fold(
        offered.len() ^ expected.len(),
        |difference, (left, right)| difference | usize::from(left ^ right),
    );
    difference == 0
}

#[cfg(test)]
mod tests {
    #[test]
    fn a_secret_matches_only_itself() {
        assert!(super::is_same_secret("Bearer abc", "Bearer abc"));
        assert!(!super::is_same_secret("Bearer abd", "Bearer abc"));
        assert!(!super::is_same_secret("Bearer ab", "Bearer abc"));
        assert!(!super::is_same_secret("", "Bearer abc"));
    }

    use std::io;
    use std::sync::atomic::{AtomicBool, Ordering};

    #[test]
    fn an_accept_failure_is_followed_by_another_accept() {
        let stopping = AtomicBool::new(false);
        let mut attempts = 0;
        super::accept_until_stopped(
            &stopping,
            || {
                attempts += 1;
                if attempts == 1 {
                    Err(io::Error::from(io::ErrorKind::Other))
                } else {
                    stopping.store(true, Ordering::Release);
                    Ok(())
                }
            },
            || {},
        );
        assert_eq!(attempts, 2);
    }

    #[test]
    fn a_busy_port_falls_back_to_the_next_available_port() {
        let mut attempted = Vec::new();
        let selected = super::bind_with(4747, |port| {
            attempted.push(port);
            if port == 4747 {
                Err(io::Error::from(io::ErrorKind::AddrInUse))
            } else {
                Ok(port)
            }
        })
        .unwrap();
        assert_eq!(selected, 4748);
        assert_eq!(attempted, [4747, 4748]);
    }
}
