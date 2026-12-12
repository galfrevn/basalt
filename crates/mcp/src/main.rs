#![deny(unused, dead_code)]

mod bridge;
mod handshake;
mod incoming;
mod limit;
mod markdown;
mod post;
mod reference;
mod reply;
mod schema;
mod search;
mod server;
mod summary;
mod surface;
#[cfg(test)]
mod tests;
mod tool;

use std::io;
use std::path::PathBuf;
use std::process::ExitCode;

const APPLICATION: &str = "dev.basalt.app";

fn main() -> ExitCode {
    let Some(home) = std::env::var_os("HOME") else {
        eprintln!("basalt-mcp needs HOME to find the Basalt data folder");
        return ExitCode::FAILURE;
    };
    let folder = PathBuf::from(home)
        .join("Library")
        .join("Application Support")
        .join(APPLICATION);
    let bridge = bridge::Bridge::new(folder);
    match server::serve(io::stdin().lock(), io::stdout().lock(), &bridge) {
        Ok(()) => ExitCode::SUCCESS,
        Err(_) => {
            eprintln!("basalt-mcp stopped because its client connection failed");
            ExitCode::FAILURE
        }
    }
}
