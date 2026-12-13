use basalt_model::{Location, Session};

pub const STEADY: u32 = 3;
pub const ABANDONED: u32 = 30;

#[derive(Default)]
pub struct Watch {
    location: Option<Location>,
    sightings: u32,
}

impl Watch {
    pub fn observe(&mut self, session: Session, location: Location) -> Session {
        if self.location == Some(location) {
            self.sightings = self.sightings.saturating_add(1);
        } else {
            self.location = Some(location);
            self.sightings = 1;
        }
        settle(session, location, self.sightings)
    }

    pub fn restart(&mut self) {
        *self = Self::default();
    }
}

fn settle(session: Session, location: Location, sightings: u32) -> Session {
    if sightings < STEADY {
        return session;
    }
    match (location, session) {
        (Location::Timeline, _) => Session::SignedIn,
        (_, Session::SigningIn) => Session::SigningIn,
        (Location::SignIn, Session::Resuming | Session::SignedIn | Session::Expired) => {
            Session::Expired
        }
        (Location::SignIn, _) => Session::SignedOut,
        (Location::Reading, Session::Starting | Session::Resuming | Session::SignedIn) => {
            Session::SignedIn
        }
        (Location::Reading, Session::SignedOut | Session::Expired) => session,
        (Location::Elsewhere, Session::Starting | Session::Resuming | Session::SignedIn)
            if sightings >= ABANDONED =>
        {
            Session::SignedOut
        }
        (Location::Elsewhere, _) => session,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const EVERY_SESSION: [Session; 6] = [
        Session::Starting,
        Session::Resuming,
        Session::SignedOut,
        Session::SigningIn,
        Session::SignedIn,
        Session::Expired,
    ];

    fn watched(session: Session, locations: &[Location]) -> Vec<Session> {
        let mut watch = Watch::default();
        let mut current = session;
        locations
            .iter()
            .map(|location| {
                current = watch.observe(current, *location);
                current
            })
            .collect()
    }

    fn steady(session: Session, location: Location, sightings: u32) -> Session {
        let locations = vec![location; sightings as usize];
        *watched(session, &locations)
            .last()
            .expect("one sighting at least")
    }

    #[test]
    fn a_steady_timeline_becomes_signed_in_from_any_state() {
        for session in EVERY_SESSION {
            assert_eq!(
                steady(session, Location::Timeline, STEADY),
                Session::SignedIn
            );
        }
    }

    #[test]
    fn a_steady_sign_in_page_signs_out_a_reader_who_never_got_in() {
        for session in [Session::Starting, Session::SignedOut] {
            assert_eq!(
                steady(session, Location::SignIn, STEADY),
                Session::SignedOut
            );
        }
        assert_eq!(
            steady(Session::SigningIn, Location::SignIn, ABANDONED),
            Session::SigningIn
        );
    }

    #[test]
    fn a_steady_sign_in_page_expires_a_session_that_was_working() {
        for session in [Session::SignedIn, Session::Resuming, Session::Expired] {
            assert_eq!(steady(session, Location::SignIn, STEADY), Session::Expired);
        }
    }

    #[test]
    fn an_expired_session_comes_back_only_with_the_timeline() {
        assert_eq!(
            steady(Session::Expired, Location::Reading, ABANDONED),
            Session::Expired
        );
        assert_eq!(
            steady(Session::Expired, Location::Elsewhere, ABANDONED),
            Session::Expired
        );
        assert_eq!(
            steady(Session::Expired, Location::Timeline, STEADY),
            Session::SignedIn
        );
    }

    #[test]
    fn an_intermediate_address_changes_nothing() {
        let sessions = watched(
            Session::SignedIn,
            &[
                Location::Timeline,
                Location::SignIn,
                Location::Elsewhere,
                Location::SignIn,
                Location::Timeline,
            ],
        );
        assert!(sessions.iter().all(|session| *session == Session::SignedIn));
    }

    #[test]
    fn a_session_that_expires_on_launch_signs_out_once_the_redirect_settles() {
        let sessions = watched(
            Session::Starting,
            &[
                Location::Timeline,
                Location::Timeline,
                Location::SignIn,
                Location::SignIn,
                Location::SignIn,
            ],
        );
        assert_eq!(
            sessions,
            [
                Session::Starting,
                Session::Starting,
                Session::Starting,
                Session::Starting,
                Session::SignedOut,
            ]
        );
    }

    #[test]
    fn a_verification_step_keeps_the_user_signing_in_until_the_timeline() {
        let mut locations = vec![Location::SignIn; 10];
        locations.extend(vec![Location::Elsewhere; ABANDONED as usize]);
        locations.extend(vec![Location::Timeline; STEADY as usize]);
        let sessions = watched(Session::SigningIn, &locations);
        let (last, before) = sessions.split_last().expect("sessions");
        assert!(before.iter().all(|session| *session == Session::SigningIn));
        assert_eq!(*last, Session::SignedIn);
    }

    #[test]
    fn a_page_that_stays_elsewhere_signs_out_so_the_user_can_see_it() {
        for session in [Session::Starting, Session::Resuming, Session::SignedIn] {
            assert_eq!(steady(session, Location::Elsewhere, ABANDONED - 1), session);
            assert_eq!(
                steady(session, Location::Elsewhere, ABANDONED),
                Session::SignedOut
            );
        }
        assert_eq!(
            steady(Session::SignedOut, Location::Elsewhere, ABANDONED),
            Session::SignedOut
        );
    }

    #[test]
    fn any_reading_page_keeps_a_session_signed_in() {
        for session in [Session::Starting, Session::Resuming, Session::SignedIn] {
            assert_eq!(
                steady(session, Location::Reading, ABANDONED * 2),
                Session::SignedIn
            );
        }
    }

    #[test]
    fn a_reading_page_does_not_sign_in_without_a_session_or_end_signing_in() {
        assert_eq!(
            steady(Session::SignedOut, Location::Reading, ABANDONED),
            Session::SignedOut
        );
        assert_eq!(
            steady(Session::SigningIn, Location::Reading, ABANDONED),
            Session::SigningIn
        );
    }

    #[test]
    fn a_restarted_watch_waits_for_the_location_to_settle_again() {
        let mut watch = Watch::default();
        for _ in 0..STEADY {
            watch.observe(Session::SignedOut, Location::Timeline);
        }
        watch.restart();
        assert_eq!(
            watch.observe(Session::SigningIn, Location::Timeline),
            Session::SigningIn
        );
    }
}
