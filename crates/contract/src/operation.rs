use basalt_model::Capture;

use crate::error::ContractError;
use crate::request::Request;
use crate::surface::{home, notifications, post, profile};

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
        name: "UserByScreenName",
        read: profile::header,
    },
    Operation {
        name: "UserOriginalsTimeline",
        read: profile::posts,
    },
    Operation {
        name: "UserRepliesTimeline",
        read: profile::replies,
    },
    Operation {
        name: "UserVideoTimeline",
        read: profile::media,
    },
    Operation {
        name: "TweetDetail",
        read: post::detail,
    },
    Operation {
        name: "TweetResultByRestId",
        read: post::single,
    },
    Operation {
        name: "NotificationsTimeline",
        read: notifications::read,
    },
];

pub(crate) fn find(name: &str) -> Option<&'static Operation> {
    OPERATIONS.iter().find(|operation| operation.name == name)
}

pub(crate) fn names() -> Vec<&'static str> {
    OPERATIONS.iter().map(|operation| operation.name).collect()
}
