use url::{Host, Url};

use crate::AssistantError;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Endpoint {
    pub is_secure: bool,
    pub host: String,
    pub port: u16,
    pub authority: String,
    path: String,
}

impl Endpoint {
    pub fn local(address: &str) -> Result<Self, AssistantError> {
        let (url, endpoint) = parse(address)?;
        let is_loopback = match url.host() {
            Some(Host::Domain(domain)) => domain.eq_ignore_ascii_case("localhost"),
            Some(Host::Ipv4(ip)) => ip.is_loopback(),
            Some(Host::Ipv6(ip)) => ip.is_loopback(),
            None => false,
        };
        is_loopback
            .then_some(endpoint)
            .ok_or(AssistantError::InvalidAddress)
    }

    pub fn remote(address: &str) -> Result<Self, AssistantError> {
        let (_, endpoint) = parse(address)?;
        endpoint
            .is_secure
            .then_some(endpoint)
            .ok_or(AssistantError::InvalidAddress)
    }

    pub fn completions(&self) -> String {
        format!("{}/chat/completions", self.path)
    }
}

fn parse(address: &str) -> Result<(Url, Endpoint), AssistantError> {
    let url = Url::parse(address.trim()).map_err(|_| AssistantError::InvalidAddress)?;
    let is_secure = match url.scheme() {
        "https" => true,
        "http" => false,
        _ => return Err(AssistantError::InvalidAddress),
    };
    if !url.username().is_empty() || url.password().is_some() {
        return Err(AssistantError::InvalidAddress);
    }
    let host = match url.host() {
        Some(Host::Domain(domain)) => domain.to_string(),
        Some(Host::Ipv4(ip)) => ip.to_string(),
        Some(Host::Ipv6(ip)) => ip.to_string(),
        None => return Err(AssistantError::InvalidAddress),
    };
    let port = url
        .port_or_known_default()
        .ok_or(AssistantError::InvalidAddress)?;
    let shown = url.host_str().ok_or(AssistantError::InvalidAddress)?;
    let authority = match url.port() {
        Some(port) => format!("{shown}:{port}"),
        None => shown.to_string(),
    };
    let path = url.path().trim_end_matches('/').to_string();
    let endpoint = Endpoint {
        is_secure,
        host,
        port,
        authority,
        path,
    };
    Ok((url, endpoint))
}

#[cfg(test)]
mod tests {
    use super::Endpoint;
    use crate::AssistantError;

    #[test]
    fn a_local_provider_must_listen_on_this_machine() {
        let endpoint = Endpoint::local("http://127.0.0.1:11434/v1").unwrap();
        assert_eq!(endpoint.host, "127.0.0.1");
        assert_eq!(endpoint.port, 11434);
        assert_eq!(endpoint.authority, "127.0.0.1:11434");
        assert_eq!(endpoint.completions(), "/v1/chat/completions");
        assert!(Endpoint::local("http://localhost:8080/v1/").is_ok());
        assert!(Endpoint::local("http://[::1]:8080").is_ok());
        assert_eq!(
            Endpoint::local("http://192.168.1.4:11434/v1"),
            Err(AssistantError::InvalidAddress)
        );
        assert_eq!(
            Endpoint::local("http://models.example.com/v1"),
            Err(AssistantError::InvalidAddress)
        );
    }

    #[test]
    fn a_remote_provider_must_use_an_encrypted_connection() {
        let endpoint = Endpoint::remote("https://router.example.com/api/v1").unwrap();
        assert!(endpoint.is_secure);
        assert_eq!(endpoint.port, 443);
        assert_eq!(endpoint.authority, "router.example.com");
        assert_eq!(endpoint.completions(), "/api/v1/chat/completions");
        assert_eq!(
            Endpoint::remote("http://router.example.com/api/v1"),
            Err(AssistantError::InvalidAddress)
        );
        assert_eq!(
            Endpoint::remote("https://name:secret@router.example.com/v1"),
            Err(AssistantError::InvalidAddress)
        );
        assert_eq!(
            Endpoint::remote("not an address"),
            Err(AssistantError::InvalidAddress)
        );
    }
}
