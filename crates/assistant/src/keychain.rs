use security_framework::item::{ItemClass, ItemSearchOptions};
use security_framework::passwords::{
    PasswordOptions, delete_generic_password, generic_password, set_generic_password,
};

use crate::{AssistantError, Secret};

const SERVICE: &str = "Basalt assistant";
const ACCOUNT: &str = "remote provider";
const ITEM_NOT_FOUND: i32 = -25300;

pub trait Keychain: Send + Sync {
    fn read(&self) -> Result<Option<Secret>, AssistantError>;
    fn contains(&self) -> Result<bool, AssistantError>;
    fn save(&self, secret: &Secret) -> Result<(), AssistantError>;
    fn delete(&self) -> Result<(), AssistantError>;
}

pub struct SystemKeychain;

impl Keychain for SystemKeychain {
    fn read(&self) -> Result<Option<Secret>, AssistantError> {
        match generic_password(PasswordOptions::new_generic_password(SERVICE, ACCOUNT)) {
            Ok(bytes) => String::from_utf8(bytes)
                .ok()
                .and_then(|value| Secret::new(&value).ok())
                .map(Some)
                .ok_or(AssistantError::InvalidKey),
            Err(failure) if failure.code() == ITEM_NOT_FOUND => Ok(None),
            Err(failure) => Err(AssistantError::Keychain(failure.code())),
        }
    }

    fn contains(&self) -> Result<bool, AssistantError> {
        let found = ItemSearchOptions::new()
            .class(ItemClass::generic_password())
            .service(SERVICE)
            .account(ACCOUNT)
            .load_attributes(true)
            .limit(1)
            .search();
        match found {
            Ok(items) => Ok(!items.is_empty()),
            Err(failure) if failure.code() == ITEM_NOT_FOUND => Ok(false),
            Err(failure) => Err(AssistantError::Keychain(failure.code())),
        }
    }

    fn save(&self, secret: &Secret) -> Result<(), AssistantError> {
        set_generic_password(SERVICE, ACCOUNT, secret.expose().as_bytes())
            .map_err(|failure| AssistantError::Keychain(failure.code()))
    }

    fn delete(&self) -> Result<(), AssistantError> {
        match delete_generic_password(SERVICE, ACCOUNT) {
            Ok(()) => Ok(()),
            Err(failure) if failure.code() == ITEM_NOT_FOUND => Ok(()),
            Err(failure) => Err(AssistantError::Keychain(failure.code())),
        }
    }
}

#[cfg(test)]
pub(crate) mod double {
    use std::sync::Mutex;

    use super::Keychain;
    use crate::{AssistantError, Secret};

    #[derive(Default)]
    pub struct MemoryKeychain {
        value: Mutex<Option<String>>,
    }

    impl Keychain for MemoryKeychain {
        fn read(&self) -> Result<Option<Secret>, AssistantError> {
            self.value
                .lock()
                .unwrap()
                .as_deref()
                .map(Secret::new)
                .transpose()
        }

        fn contains(&self) -> Result<bool, AssistantError> {
            Ok(self.value.lock().unwrap().is_some())
        }

        fn save(&self, secret: &Secret) -> Result<(), AssistantError> {
            *self.value.lock().unwrap() = Some(secret.expose().to_string());
            Ok(())
        }

        fn delete(&self) -> Result<(), AssistantError> {
            *self.value.lock().unwrap() = None;
            Ok(())
        }
    }
}

#[cfg(test)]
mod tests {
    use super::Keychain;
    use super::double::MemoryKeychain;
    use crate::Secret;

    #[test]
    fn a_saved_key_can_be_replaced_and_deleted() {
        let keychain = MemoryKeychain::default();
        assert!(!keychain.contains().unwrap());
        keychain.save(&Secret::new("fake-first").unwrap()).unwrap();
        keychain.save(&Secret::new("fake-second").unwrap()).unwrap();
        assert!(keychain.contains().unwrap());
        assert_eq!(keychain.read().unwrap().unwrap().expose(), "fake-second");
        keychain.delete().unwrap();
        keychain.delete().unwrap();
        assert!(keychain.read().unwrap().is_none());
    }
}
