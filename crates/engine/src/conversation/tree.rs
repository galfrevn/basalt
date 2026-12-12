pub const DEEPEST_LEVEL: usize = 4;

pub struct Tree {
    parents: Vec<Option<usize>>,
    children: Vec<Vec<usize>>,
    roots: Vec<usize>,
}

pub struct Placed {
    pub node: usize,
    pub rails: Vec<bool>,
    pub replies: u32,
    pub is_cut: bool,
}

impl Tree {
    pub fn new(parents: &[Option<usize>], ranks_later: impl Fn(usize) -> bool) -> Self {
        let mut tree = Self {
            parents: parents.to_vec(),
            children: vec![Vec::new(); parents.len()],
            roots: Vec::new(),
        };
        for (node, parent) in parents.iter().enumerate() {
            match parent {
                Some(parent) => tree.children[*parent].push(node),
                None => tree.roots.push(node),
            }
        }
        let mut is_reached = vec![false; parents.len()];
        for root in tree.roots.clone() {
            tree.reach(root, &mut is_reached);
        }
        for node in 0..parents.len() {
            if !is_reached[node] {
                let earliest = tree.earliest_in_cycle(node);
                tree.cut(earliest);
                tree.reach(earliest, &mut is_reached);
            }
        }
        tree.roots.sort_by_key(|&node| (ranks_later(node), node));
        for siblings in &mut tree.children {
            siblings.sort_by_key(|&node| (ranks_later(node), node));
        }
        tree
    }

    pub fn parent(&self, node: usize) -> Option<usize> {
        self.parents[node]
    }

    pub fn place(&self) -> Vec<Placed> {
        let mut placed: Vec<Placed> = Vec::new();
        let mut pending: Vec<(usize, Vec<bool>)> = self
            .roots
            .iter()
            .rev()
            .map(|&root| (root, Vec::new()))
            .collect();
        while let Some((node, rails)) = pending.pop() {
            let children = &self.children[node];
            let is_cut = children.len() > 1 && rails.len() >= DEEPEST_LEVEL;
            if !is_cut {
                let last = children.len().saturating_sub(1);
                pending.extend(children.iter().enumerate().rev().map(|(position, &child)| {
                    let mut below = rails.clone();
                    if children.len() > 1 {
                        below.push(position < last);
                    }
                    (child, below)
                }));
            }
            placed.push(Placed {
                node,
                rails,
                replies: 0,
                is_cut,
            });
        }
        let mut sizes = vec![0u32; self.parents.len()];
        for item in placed.iter_mut().rev() {
            let replies: u32 = if item.is_cut {
                0
            } else {
                self.children[item.node]
                    .iter()
                    .map(|&child| sizes[child])
                    .sum()
            };
            sizes[item.node] = replies + 1;
            item.replies = replies;
        }
        placed
    }

    fn reach(&self, from: usize, is_reached: &mut [bool]) {
        let mut pending = vec![from];
        while let Some(node) = pending.pop() {
            if !is_reached[node] {
                is_reached[node] = true;
                pending.extend(&self.children[node]);
            }
        }
    }

    fn earliest_in_cycle(&self, unreached: usize) -> usize {
        let step = |node: usize| self.parents[node].unwrap_or(node);
        let inside = (0..self.parents.len()).fold(unreached, |node, _| step(node));
        let mut earliest = inside;
        let mut current = step(inside);
        while current != inside {
            earliest = earliest.min(current);
            current = step(current);
        }
        earliest
    }

    fn cut(&mut self, node: usize) {
        if let Some(parent) = self.parents[node].take() {
            self.children[parent].retain(|&child| child != node);
        }
        self.roots.push(node);
    }
}
