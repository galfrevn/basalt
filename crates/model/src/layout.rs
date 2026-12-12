use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{Arrangement, Density, HomeTab, NotificationsTab, Surface, Width};

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", default)]
#[ts(export)]
pub struct Layout {
    pub is_sidebar_collapsed: bool,
    pub width: Width,
    pub density: Density,
    pub is_context_open: bool,
    pub is_focus_mode: bool,
    pub is_reading_position_remembered: bool,
    pub arrangement: Arrangement,
    pub columns: Vec<Surface>,
}

impl Default for Layout {
    fn default() -> Self {
        Self {
            is_sidebar_collapsed: false,
            width: Width::default(),
            density: Density::default(),
            is_context_open: false,
            is_focus_mode: false,
            is_reading_position_remembered: true,
            arrangement: Arrangement::default(),
            columns: vec![
                Surface::Home {
                    tab: HomeTab::ForYou,
                },
                Surface::Notifications {
                    tab: NotificationsTab::All,
                },
            ],
        }
    }
}

#[cfg(test)]
mod tests {
    use super::Layout;
    use crate::{Arrangement, Density, Surface};

    #[test]
    fn a_new_layout_reads_one_comfortable_column_and_offers_home_and_notifications_as_columns() {
        let layout = Layout::default();
        assert_eq!(layout.arrangement, Arrangement::Single);
        assert_eq!(layout.density, Density::Comfortable);
        assert!(matches!(
            layout.columns.as_slice(),
            [Surface::Home { .. }, Surface::Notifications { .. }]
        ));
    }
}
