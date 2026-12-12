use basalt_model::Capture;

use crate::error::ContractError;
use crate::request::Request;
use crate::surface::{bookmarks, home, list, lists};

pub(crate) type Reader = fn(&Request, &str) -> Result<Option<Capture>, ContractError>;

pub(crate) struct Operation {
    pub name: &'static str,
    pub read: Reader,
}

pub(crate) const OPERATIONS: &[Operation] = &[
    Operation {
        name: "HomeTimeline",
        read: home::for_you,
    },
    Operation {
        name: "HomeLatestTimeline",
        read: home::following,
    },
    Operation {
        name: "HomeLatestTimelineQuery",
        read: home::following,
    },
    Operation {
        name: "BookmarkTimeline",
        read: bookmarks::read,
    },
    Operation {
        name: "listsManagementQuery",
        read: lists::read,
    },
    Operation {
        name: "ListByIdQuery",
        read: list::header,
    },
    Operation {
        name: "ListTimeline",
        read: list::page,
    },
];

pub(crate) fn find(name: &str) -> Option<&'static Operation> {
    OPERATIONS.iter().find(|operation| operation.name == name)
}

pub(crate) fn names() -> Vec<&'static str> {
    OPERATIONS.iter().map(|operation| operation.name).collect()
}
