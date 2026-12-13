use basalt_model::{PostIdentifier, Translation, TranslationPhase};

#[derive(Default)]
pub struct Translations {
    kept: Vec<Translation>,
}

impl Translations {
    pub fn begin(&mut self, post: PostIdentifier, source: Option<String>) -> bool {
        match self.find(&post) {
            Some(translation) if translation.phase == TranslationPhase::Translating => false,
            Some(translation) => {
                translation.phase = TranslationPhase::Translating;
                translation.source = source;
                translation.text.clear();
                true
            }
            None => {
                self.kept.push(Translation {
                    post,
                    source,
                    text: String::new(),
                    phase: TranslationPhase::Translating,
                });
                true
            }
        }
    }

    pub fn finish(&mut self, post: &PostIdentifier, text: String) -> bool {
        self.settle(post, TranslationPhase::Shown, text)
    }

    pub fn fail(&mut self, post: &PostIdentifier) -> bool {
        self.settle(post, TranslationPhase::Failed, String::new())
    }

    pub fn turn(&mut self, post: &PostIdentifier) -> bool {
        let Some(translation) = self.find(post) else {
            return false;
        };
        translation.phase = match translation.phase {
            TranslationPhase::Shown => TranslationPhase::Original,
            TranslationPhase::Original => TranslationPhase::Shown,
            phase => phase,
        };
        true
    }

    pub fn is_turned(&self, post: &PostIdentifier) -> bool {
        self.kept.iter().any(|translation| {
            &translation.post == post
                && matches!(
                    translation.phase,
                    TranslationPhase::Shown | TranslationPhase::Original
                )
        })
    }

    pub fn published(&self) -> Vec<Translation> {
        self.kept.clone()
    }

    fn settle(&mut self, post: &PostIdentifier, phase: TranslationPhase, text: String) -> bool {
        let Some(translation) = self.find(post) else {
            return false;
        };
        if translation.phase != TranslationPhase::Translating {
            return false;
        }
        translation.phase = phase;
        translation.text = text;
        true
    }

    fn find(&mut self, post: &PostIdentifier) -> Option<&mut Translation> {
        self.kept
            .iter_mut()
            .find(|translation| &translation.post == post)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn post() -> PostIdentifier {
        PostIdentifier(String::from("1"))
    }

    #[test]
    fn a_post_being_translated_says_so_until_the_text_arrives() {
        let mut translations = Translations::default();
        assert!(translations.begin(post(), Some(String::from("Japanese"))));
        assert_eq!(
            translations.published()[0].phase,
            TranslationPhase::Translating
        );
        assert!(translations.finish(&post(), String::from("Good morning")));
        assert_eq!(
            translations.published(),
            [Translation {
                post: post(),
                source: Some(String::from("Japanese")),
                text: String::from("Good morning"),
                phase: TranslationPhase::Shown,
            }]
        );
    }

    #[test]
    fn asking_again_while_a_post_is_being_translated_changes_nothing() {
        let mut translations = Translations::default();
        translations.begin(post(), None);
        assert!(!translations.begin(post(), None));
    }

    #[test]
    fn a_translated_post_turns_between_the_translation_and_the_original() {
        let mut translations = Translations::default();
        translations.begin(post(), None);
        translations.finish(&post(), String::from("Good morning"));
        assert!(translations.turn(&post()));
        assert_eq!(
            translations.published()[0].phase,
            TranslationPhase::Original
        );
        assert!(translations.turn(&post()));
        assert_eq!(translations.published()[0].phase, TranslationPhase::Shown);
    }

    #[test]
    fn a_translation_that_did_not_arrive_keeps_no_text() {
        let mut translations = Translations::default();
        translations.begin(post(), Some(String::from("Japanese")));
        assert!(translations.fail(&post()));
        assert_eq!(translations.published()[0].phase, TranslationPhase::Failed);
        assert!(translations.published()[0].text.is_empty());
    }

    #[test]
    fn a_post_nobody_asked_about_has_nothing_to_settle_or_turn() {
        let mut translations = Translations::default();
        assert!(!translations.finish(&post(), String::from("Good morning")));
        assert!(!translations.fail(&post()));
        assert!(!translations.turn(&post()));
        assert!(translations.published().is_empty());
    }

    #[test]
    fn asking_again_after_a_failure_starts_over() {
        let mut translations = Translations::default();
        translations.begin(post(), None);
        translations.fail(&post());
        assert!(translations.begin(post(), Some(String::from("Japanese"))));
        assert_eq!(
            translations.published()[0].phase,
            TranslationPhase::Translating
        );
        assert_eq!(translations.published().len(), 1);
    }
}
