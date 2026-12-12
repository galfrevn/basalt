#![deny(unused, dead_code)]

mod server;
mod token;

pub use server::{Cache, Server, SignedOut};
pub use token::Token;

#[cfg(test)]
use server::request;

#[cfg(test)]
mod tests {
    use super::Cache as _;
    use std::os::unix::fs::PermissionsExt;
    use std::sync::Arc;

    #[test]
    fn a_token_is_private_and_survives_reopening() {
        let folder = tempfile::tempdir().unwrap();
        let first = super::Token::open(folder.path()).unwrap();
        let second = super::Token::open(folder.path()).unwrap();
        assert_eq!(first.value(), second.value());
        assert_eq!(first.value().len(), 64);
        assert!(first.value().bytes().all(|byte| byte.is_ascii_hexdigit()));
        let permissions = std::fs::metadata(folder.path().join("bridge-token"))
            .unwrap()
            .permissions()
            .mode();
        assert_eq!(permissions & 0o777, 0o600);
    }

    #[test]
    fn regeneration_replaces_the_token_on_disk() {
        let folder = tempfile::tempdir().unwrap();
        let mut token = super::Token::open(folder.path()).unwrap();
        let original = token.value().to_string();
        token.regenerate().unwrap();
        assert_ne!(original, token.value());
        assert_eq!(
            token.value(),
            super::Token::open(folder.path()).unwrap().value()
        );
    }

    #[test]
    fn a_malformed_saved_token_is_replaced() {
        let folder = tempfile::tempdir().unwrap();
        std::fs::write(folder.path().join("bridge-token"), "invalid").unwrap();
        let token = super::Token::open(folder.path()).unwrap();
        assert_eq!(token.value().len(), 64);
        assert_eq!(
            std::fs::read_to_string(folder.path().join("bridge-token")).unwrap(),
            token.value()
        );
    }

    struct Cache;

    impl super::Cache for Cache {
        fn feed(&self, surface: &str) -> Result<Option<String>, super::SignedOut> {
            Ok((surface == "bookmarks").then(|| String::from("[{\"identifier\":\"42\"}]")))
        }

        fn post(&self, identifier: &str) -> Result<Option<String>, super::SignedOut> {
            Ok((identifier == "42").then(|| String::from("{\"identifier\":\"42\"}")))
        }

        fn surfaces(&self) -> Result<String, super::SignedOut> {
            Ok(String::from(
                "[{\"surface\":\"bookmarks\",\"count\":1,\"updatedAt\":1}]",
            ))
        }
    }

    #[test]
    fn every_endpoint_requires_a_valid_token_and_a_local_host_without_origin() {
        let cache = Cache;
        let allowed = [
            ("Host", "127.0.0.1:1234"),
            ("Authorization", "Bearer secret"),
        ];
        assert_eq!(
            super::request("GET", "/v1/surfaces", &allowed, 1234, "secret", &cache).0,
            200
        );
        assert_eq!(
            super::request("GET", "/v1/surfaces", &allowed[..1], 1234, "secret", &cache).0,
            401
        );
        assert_eq!(
            super::request(
                "GET",
                "/v1/surfaces",
                &[("Host", "remote:1234"), ("Authorization", "Bearer secret")],
                1234,
                "secret",
                &cache
            )
            .0,
            403
        );
        assert_eq!(
            super::request(
                "GET",
                "/v1/surfaces",
                &[
                    ("Host", "localhost:1234"),
                    ("Authorization", "Bearer secret"),
                    ("Origin", "null")
                ],
                1234,
                "secret",
                &cache
            )
            .0,
            403
        );
        assert_eq!(
            super::request(
                "GET",
                "/v1/surfaces",
                &[
                    ("Host", "localhost:1234"),
                    ("Authorization", "Bearer wrong")
                ],
                1234,
                "secret",
                &cache
            )
            .0,
            401
        );
    }

    #[test]
    fn missing_or_duplicate_hosts_and_duplicate_authorizations_are_rejected() {
        let cache = Cache;
        assert_eq!(
            super::request(
                "GET",
                "/v1/surfaces",
                &[("Authorization", "Bearer secret")],
                1234,
                "secret",
                &cache
            )
            .0,
            403
        );
        assert_eq!(
            super::request(
                "GET",
                "/v1/surfaces",
                &[
                    ("Host", "localhost:1234"),
                    ("host", "localhost:1234"),
                    ("Authorization", "Bearer secret")
                ],
                1234,
                "secret",
                &cache
            )
            .0,
            403
        );
        assert_eq!(
            super::request(
                "GET",
                "/v1/surfaces",
                &[
                    ("Host", "localhost:1234"),
                    ("Authorization", "Bearer secret"),
                    ("authorization", "Bearer secret")
                ],
                1234,
                "secret",
                &cache
            )
            .0,
            401
        );
    }

    #[test]
    fn endpoints_return_only_cached_data() {
        let cache = Cache;
        let headers = [
            ("Host", "localhost:1234"),
            ("Authorization", "Bearer secret"),
        ];
        let call = |path| super::request("GET", path, &headers, 1234, "secret", &cache);
        assert_eq!(
            call("/v1/feed?surface=bookmarks"),
            (200, String::from("[{\"identifier\":\"42\"}]"))
        );
        assert_eq!(
            call("/v1/post/42"),
            (200, String::from("{\"identifier\":\"42\"}"))
        );
        assert_eq!(call("/v1/surfaces"), (200, cache.surfaces().unwrap()));
        assert_eq!(call("/v1/feed?surface=unknown").0, 404);
        assert_eq!(call("/v1/post/missing").0, 404);
        assert_eq!(
            super::request("POST", "/v1/surfaces", &headers, 1234, "secret", &cache).0,
            405
        );
    }

    #[test]
    fn signed_out_sessions_return_a_service_unavailable_error_for_every_read() {
        struct SignedOut;
        impl super::Cache for SignedOut {
            fn feed(&self, _: &str) -> Result<Option<String>, super::SignedOut> {
                Err(super::SignedOut)
            }
            fn post(&self, _: &str) -> Result<Option<String>, super::SignedOut> {
                Err(super::SignedOut)
            }
            fn surfaces(&self) -> Result<String, super::SignedOut> {
                Err(super::SignedOut)
            }
        }
        let headers = [
            ("Host", "localhost:1234"),
            ("Authorization", "Bearer secret"),
        ];
        for path in ["/v1/surfaces", "/v1/feed?surface=bookmarks", "/v1/post/42"] {
            let response = super::request("GET", path, &headers, 1234, "secret", &SignedOut);
            assert_eq!(response.0, 503);
            assert!(!response.1.contains("sensitive"));
            assert!(response.1.contains("error"));
        }
    }

    #[test]
    fn a_server_starts_on_an_ephemeral_loopback_port_and_stops() {
        use std::io::{Read, Write};
        use std::net::{IpAddr, Ipv4Addr, TcpStream};
        let server = super::Server::start(0, String::from("secret"), Arc::new(Cache)).unwrap();
        let address = server.address();
        assert_eq!(address.ip(), IpAddr::V4(Ipv4Addr::LOCALHOST));
        let mut stream = TcpStream::connect(address).unwrap();
        write!(
            stream,
            "GET /v1/surfaces HTTP/1.1\r\nHost: {address}\r\nAuthorization: Bearer secret\r\n\r\n"
        )
        .unwrap();
        let mut response = String::new();
        stream.read_to_string(&mut response).unwrap();
        assert!(response.starts_with("HTTP/1.1 200"));
        drop(server);
        assert!(TcpStream::connect(address).is_err());
    }
}
