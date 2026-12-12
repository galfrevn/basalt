use std::collections::VecDeque;
use std::sync::Arc;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Chunk {
    pub first: u64,
    pub total: u64,
    pub bytes: Arc<Vec<u8>>,
}

impl Chunk {
    pub fn last(&self) -> u64 {
        self.first + self.bytes.len() as u64 - 1
    }
}

struct Held {
    address: String,
    index: u64,
    chunk: Chunk,
}

pub struct Chunks {
    held: VecDeque<Held>,
    bytes: u64,
    budget: u64,
}

impl Chunks {
    pub fn new(budget: u64) -> Self {
        Self {
            held: VecDeque::new(),
            bytes: 0,
            budget,
        }
    }

    pub fn get(&mut self, address: &str, index: u64) -> Option<Chunk> {
        let position = self
            .held
            .iter()
            .position(|held| held.index == index && held.address == address)?;
        let held = self.held.remove(position)?;
        let chunk = held.chunk.clone();
        self.held.push_back(held);
        Some(chunk)
    }

    pub fn insert(&mut self, address: &str, index: u64, chunk: Chunk) {
        if self.get(address, index).is_some() {
            return;
        }
        self.bytes += chunk.bytes.len() as u64;
        self.held.push_back(Held {
            address: address.to_owned(),
            index,
            chunk,
        });
        while self.bytes > self.budget
            && let Some(oldest) = self.held.pop_front()
        {
            self.bytes -= oldest.chunk.bytes.len() as u64;
        }
    }
}
