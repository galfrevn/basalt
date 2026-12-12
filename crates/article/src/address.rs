use std::net::{IpAddr, Ipv4Addr, Ipv6Addr};
use url::{Host, Url};

use crate::ArticleError;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Address(Url);

impl Address {
    pub fn parse(text: &str) -> Result<Self, ArticleError> {
        Url::parse(text.trim())
            .map_err(|_| ArticleError::UnsupportedAddress)
            .and_then(Self::checked)
    }

    pub fn follow(&self, location: &str) -> Result<Self, ArticleError> {
        self.0
            .join(location.trim())
            .map_err(|_| ArticleError::UnsupportedAddress)
            .and_then(Self::checked)
    }

    pub fn as_str(&self) -> &str {
        self.0.as_str()
    }

    pub fn host(&self) -> &str {
        self.0.host_str().unwrap_or_default()
    }

    pub fn resolve(&self, reference: &str) -> Option<Url> {
        self.0.join(reference.trim()).ok()
    }

    fn checked(mut url: Url) -> Result<Self, ArticleError> {
        let is_web = matches!(url.scheme(), "http" | "https");
        let has_credentials = !url.username().is_empty() || url.password().is_some();
        let is_public_host = match url.host() {
            Some(Host::Domain(domain)) => !is_local_name(domain),
            Some(Host::Ipv4(numbers)) => is_public(IpAddr::V4(numbers)),
            Some(Host::Ipv6(numbers)) => is_public(IpAddr::V6(numbers)),
            None => false,
        };
        if !is_web || has_credentials || !is_public_host {
            return Err(ArticleError::UnsupportedAddress);
        }
        url.set_fragment(None);
        Ok(Self(url))
    }
}

fn is_local_name(domain: &str) -> bool {
    let domain = domain.trim_end_matches('.').to_ascii_lowercase();
    !domain.contains('.')
        || domain.ends_with(".localhost")
        || domain.ends_with(".local")
        || domain.ends_with(".internal")
}

pub fn is_public(address: IpAddr) -> bool {
    match address {
        IpAddr::V4(numbers) => is_public_version_four(numbers),
        IpAddr::V6(numbers) => match numbers.to_ipv4_mapped() {
            Some(mapped) => is_public_version_four(mapped),
            None => is_public_version_six(numbers),
        },
    }
}

fn is_public_version_four(address: Ipv4Addr) -> bool {
    let [first, second, third, _] = address.octets();
    let is_reserved = first == 0
        || first >= 240
        || (first == 100 && (64..128).contains(&second))
        || (first == 192 && second == 0 && third == 0)
        || (first == 198 && (18..20).contains(&second));
    !(is_reserved
        || address.is_private()
        || address.is_loopback()
        || address.is_link_local()
        || address.is_broadcast()
        || address.is_documentation()
        || address.is_multicast())
}

fn is_public_version_six(address: Ipv6Addr) -> bool {
    let [first, second, ..] = address.segments();
    let is_unique_local = first & 0xfe00 == 0xfc00;
    let is_link_local = first & 0xffc0 == 0xfe80;
    let is_documentation = first == 0x2001 && second == 0x0db8;
    !(address.is_loopback()
        || address.is_unspecified()
        || address.is_multicast()
        || is_unique_local
        || is_link_local
        || is_documentation)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_public_web_address_is_accepted_without_its_fragment() {
        let address = Address::parse(" https://example.com/essay?page=2#notes ").unwrap();
        assert_eq!(address.as_str(), "https://example.com/essay?page=2");
        assert_eq!(address.host(), "example.com");
    }

    #[test]
    fn addresses_that_are_not_on_the_public_web_are_refused() {
        for refused in [
            "javascript:alert(1)",
            "data:text/html,<p>hello</p>",
            "file:///etc/hosts",
            "ftp://example.com/file",
            "mailto:someone@example.com",
            "http://localhost:4747/feed",
            "http://printer.local/",
            "http://intranet/",
            "http://127.0.0.1/",
            "http://10.0.0.8/",
            "http://192.168.1.1/admin",
            "http://169.254.169.254/latest",
            "http://[::1]/",
            "http://[fd00::1]/",
            "http://[::ffff:127.0.0.1]/",
            "https://user:secret@example.com/",
            "not an address",
        ] {
            assert_eq!(
                Address::parse(refused),
                Err(ArticleError::UnsupportedAddress),
                "{refused}"
            );
        }
    }

    #[test]
    fn a_redirect_follows_relative_locations_and_refuses_other_schemes() {
        let address = Address::parse("https://example.com/a/b").unwrap();
        assert_eq!(
            address.follow("../c").unwrap().as_str(),
            "https://example.com/c"
        );
        assert_eq!(
            address.follow("javascript:alert(1)"),
            Err(ArticleError::UnsupportedAddress)
        );
        assert_eq!(
            address.follow("http://127.0.0.1/"),
            Err(ArticleError::UnsupportedAddress)
        );
    }

    #[test]
    fn public_and_private_numeric_hosts_are_told_apart() {
        assert!(is_public("93.184.216.34".parse().unwrap()));
        assert!(is_public("2606:2800:220:1::".parse().unwrap()));
        assert!(!is_public("172.16.4.2".parse().unwrap()));
        assert!(!is_public("100.64.0.1".parse().unwrap()));
        assert!(!is_public("fe80::1".parse().unwrap()));
        assert!(!is_public("0.0.0.0".parse().unwrap()));
    }
}
