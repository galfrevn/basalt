use basalt_model::Session;
use tauri::{LogicalPosition, LogicalSize};

const TITLE_BAR: f64 = 52.0;
const MARGIN: f64 = 64.0;

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Placement {
    Hidden,
    Covering,
}

impl Placement {
    pub fn for_session(session: Session) -> Self {
        match session {
            Session::SigningIn => Self::Covering,
            Session::Starting
            | Session::Resuming
            | Session::SignedOut
            | Session::SignedIn
            | Session::Expired => Self::Hidden,
        }
    }

    pub fn frame(self, window: LogicalSize<f64>) -> (LogicalPosition<f64>, LogicalSize<f64>) {
        match self {
            Self::Hidden => (LogicalPosition::new(-(window.width + MARGIN), 0.0), window),
            Self::Covering => (
                LogicalPosition::new(0.0, TITLE_BAR),
                LogicalSize::new(window.width, (window.height - TITLE_BAR).max(0.0)),
            ),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const WINDOW: LogicalSize<f64> = LogicalSize::new(1100.0, 820.0);

    #[test]
    fn the_hidden_site_sits_entirely_outside_the_window_at_full_size() {
        let (position, size) = Placement::Hidden.frame(WINDOW);
        assert!(position.x + size.width < 0.0);
        assert_eq!(size, WINDOW);
    }

    #[test]
    fn the_covering_site_leaves_the_title_bar_visible() {
        let (position, size) = Placement::Covering.frame(WINDOW);
        assert_eq!(position, LogicalPosition::new(0.0, TITLE_BAR));
        assert_eq!(size, LogicalSize::new(1100.0, 820.0 - TITLE_BAR));
    }

    #[test]
    fn only_signing_in_shows_the_site() {
        assert_eq!(
            Placement::for_session(Session::SigningIn),
            Placement::Covering
        );
        for session in [
            Session::Starting,
            Session::Resuming,
            Session::SignedOut,
            Session::SignedIn,
            Session::Expired,
        ] {
            assert_eq!(Placement::for_session(session), Placement::Hidden);
        }
    }
}
