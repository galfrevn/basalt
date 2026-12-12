use std::time::Duration;

use ureq::Agent;
use ureq::config::Config;
use ureq::http::Uri;
use ureq::tls::{RootCerts, TlsConfig, TlsProvider};
use ureq::unversioned::resolver::{DefaultResolver, ResolvedSocketAddrs, Resolver};
use ureq::unversioned::transport::{DefaultConnector, NextTimeout};

use crate::ArticleError;
use crate::address::{Address, is_public};
use crate::network::Network;
use crate::reply::Reply;

const USER_AGENT: &str = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
const ACCEPT: &str = "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5";
const TIMEOUT: Duration = Duration::from_secs(15);

pub struct Web {
    agent: Agent,
}

impl Default for Web {
    fn default() -> Self {
        let configuration = Agent::config_builder()
            .max_redirects(0)
            .http_status_as_error(false)
            .timeout_global(Some(TIMEOUT))
            .user_agent(USER_AGENT)
            .proxy(None)
            .tls_config(
                TlsConfig::builder()
                    .provider(TlsProvider::NativeTls)
                    .root_certs(RootCerts::PlatformVerifier)
                    .build(),
            )
            .build();
        Self {
            agent: Agent::with_parts(
                configuration,
                DefaultConnector::default(),
                PublicResolver::default(),
            ),
        }
    }
}

impl Network for Web {
    fn get(&self, address: &Address) -> Result<Reply, ArticleError> {
        let response = self
            .agent
            .get(address.as_str())
            .header("Accept", ACCEPT)
            .call()
            .map_err(|_| ArticleError::Unreachable)?;
        let header = |name: &str| {
            response
                .headers()
                .get(name)
                .and_then(|value| value.to_str().ok())
                .map(String::from)
        };
        let status = response.status().as_u16();
        let location = header("location");
        let content_type = header("content-type");
        Ok(Reply {
            status,
            location,
            content_type,
            body: Box::new(response.into_body().into_reader()),
        })
    }
}

#[derive(Debug, Default)]
struct PublicResolver(DefaultResolver);

impl Resolver for PublicResolver {
    fn resolve(
        &self,
        uri: &Uri,
        configuration: &Config,
        timeout: NextTimeout,
    ) -> Result<ResolvedSocketAddrs, ureq::Error> {
        let mut resolved = self.0.resolve(uri, configuration, timeout)?;
        let public: Vec<_> = resolved
            .iter()
            .copied()
            .filter(|socket| is_public(socket.ip()))
            .collect();
        resolved.truncate(0);
        for socket in public {
            resolved.push(socket);
        }
        if resolved.is_empty() {
            return Err(ureq::Error::HostNotFound);
        }
        Ok(resolved)
    }
}
