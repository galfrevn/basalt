use basalt_model::{Location, Session};

pub fn from_location(session: Session, location: Location) -> Session {
    match location {
        Location::Timeline => Session::SignedIn,
        Location::SignIn => {
            if matches!(session, Session::SigningIn) {
                Session::SigningIn
            } else {
                Session::SignedOut
            }
        }
        Location::Elsewhere => session,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn timeline_becomes_signed_in_from_any_state() {
        assert_eq!(
            from_location(Session::Starting, Location::Timeline),
            Session::SignedIn
        );
        assert_eq!(
            from_location(Session::SigningIn, Location::Timeline),
            Session::SignedIn
        );
        assert_eq!(
            from_location(Session::SignedOut, Location::Timeline),
            Session::SignedIn
        );
        assert_eq!(
            from_location(Session::SignedIn, Location::Timeline),
            Session::SignedIn
        );
    }

    #[test]
    fn sign_in_location_becomes_signed_out_except_when_signing_in() {
        assert_eq!(
            from_location(Session::Starting, Location::SignIn),
            Session::SignedOut
        );
        assert_eq!(
            from_location(Session::SigningIn, Location::SignIn),
            Session::SigningIn
        );
        assert_eq!(
            from_location(Session::SignedOut, Location::SignIn),
            Session::SignedOut
        );
        assert_eq!(
            from_location(Session::SignedIn, Location::SignIn),
            Session::SignedOut
        );
    }

    #[test]
    fn elsewhere_changes_nothing() {
        assert_eq!(
            from_location(Session::Starting, Location::Elsewhere),
            Session::Starting
        );
        assert_eq!(
            from_location(Session::SigningIn, Location::Elsewhere),
            Session::SigningIn
        );
        assert_eq!(
            from_location(Session::SignedOut, Location::Elsewhere),
            Session::SignedOut
        );
        assert_eq!(
            from_location(Session::SignedIn, Location::Elsewhere),
            Session::SignedIn
        );
    }
}
