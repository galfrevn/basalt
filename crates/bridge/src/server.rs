use std::io::{self, Read, Write};
use std::net::{Ipv4Addr, SocketAddr, TcpListener, TcpStream};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, RwLock};
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant};

pub trait Cache: Send + Sync + 'static {
    fn feed(&self, surface: &str) -> Option<String>;
    fn post(&self, identifier: &str) -> Option<String>;
    fn surfaces(&self) -> String;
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
                while !stopping.load(Ordering::Acquire) {
                    match listener.accept() {
                        Ok((stream, _)) => serve(stream, address.port(), &token, &*cache),
                        Err(failure) if failure.kind() == io::ErrorKind::WouldBlock => {
                            thread::sleep(Duration::from_millis(20));
                        }
                        Err(_) => break,
                    }
                }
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
    if authorizations.len() != 1 || authorizations[0] != format!("Bearer {token}") {
        return (401, String::new());
    }
    if method != "GET" {
        return (405, String::new());
    }
    let body = if path == "/v1/surfaces" {
        Some(cache.surfaces())
    } else if let Some(surface) = path.strip_prefix("/v1/feed?surface=") {
        match surface {
            "home-for-you" | "home-following" | "bookmarks" | "notifications" => {
                cache.feed(surface)
            }
            _ => None,
        }
    } else if let Some(identifier) = path.strip_prefix("/v1/post/") {
        if identifier.is_empty() || identifier.contains(['/', '?', '#']) {
            None
        } else {
            cache.post(identifier)
        }
    } else {
        None
    };
    body.map_or_else(|| (404, String::new()), |body| (200, body))
}

#[cfg(test)]
mod tests {
    use std::io;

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
