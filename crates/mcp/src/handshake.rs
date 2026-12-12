use serde::{Deserialize, Serialize};

const VERSIONS: [&str; 4] = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Initialize {
    protocol_version: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Initialized {
    protocol_version: &'static str,
    capabilities: Capabilities,
    server_info: Identity,
    instructions: &'static str,
}

#[derive(Serialize)]
struct Capabilities {
    tools: Nothing,
}

#[derive(Serialize)]
struct Nothing {}

#[derive(Serialize)]
struct Identity {
    name: &'static str,
    title: &'static str,
    version: &'static str,
}

impl Initialize {
    pub fn answer(&self) -> Initialized {
        Initialized {
            protocol_version: VERSIONS
                .into_iter()
                .find(|version| *version == self.protocol_version)
                .unwrap_or(VERSIONS[0]),
            capabilities: Capabilities { tools: Nothing {} },
            server_info: Identity {
                name: "basalt",
                title: "Basalt",
                version: env!("CARGO_PKG_VERSION"),
            },
            instructions: "Reads posts that the Basalt desktop app has already loaded, through its \
                           local bridge. Every tool is read-only and never acts on the account.",
        }
    }
}
