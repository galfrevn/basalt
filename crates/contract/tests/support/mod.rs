use basalt_model::{Entry, PostEntry};

pub fn post_entry(entry: &Entry) -> &PostEntry {
    let Entry::Post(post) = entry else {
        panic!("expected a post entry");
    };
    post
}
