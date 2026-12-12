use basalt_model::{AssistantSettings, Provider};

use crate::{AssistantError, Endpoint, Keychain, Secret};

#[derive(Debug)]
pub struct Target {
    pub endpoint: Endpoint,
    pub model: String,
    pub secret: Option<Secret>,
}

impl Target {
    pub fn choose(
        settings: &AssistantSettings,
        consent: Option<&str>,
        keychain: &dyn Keychain,
    ) -> Result<Self, AssistantError> {
        match settings.provider {
            Provider::Local => Ok(Self {
                endpoint: Endpoint::local(&settings.local_address)?,
                model: chosen(&settings.local_model)?,
                secret: None,
            }),
            Provider::Remote => {
                let endpoint = Endpoint::remote(&settings.remote_address)?;
                let model = chosen(&settings.remote_model)?;
                let secret = keychain.read()?.ok_or(AssistantError::MissingKey)?;
                if consent != Some(settings.remote_address.as_str()) {
                    return Err(AssistantError::ConsentRequired {
                        address: settings.remote_address.clone(),
                    });
                }
                Ok(Self {
                    endpoint,
                    model,
                    secret: Some(secret),
                })
            }
        }
    }
}

fn chosen(model: &str) -> Result<String, AssistantError> {
    let model = model.trim();
    if model.is_empty() {
        return Err(AssistantError::MissingModel);
    }
    Ok(model.to_string())
}

#[cfg(test)]
mod tests {
    use basalt_model::{AssistantSettings, Provider};

    use super::Target;
    use crate::keychain::double::MemoryKeychain;
    use crate::{AssistantError, Keychain, Secret};

    fn remote() -> AssistantSettings {
        AssistantSettings {
            provider: Provider::Remote,
            remote_address: String::from("https://router.example.com/api/v1"),
            remote_model: String::from("small-model"),
            ..AssistantSettings::default()
        }
    }

    #[test]
    fn a_local_provider_needs_no_key_and_no_consent() {
        let settings = AssistantSettings {
            local_model: String::from("small-model"),
            ..AssistantSettings::default()
        };
        let target = Target::choose(&settings, None, &MemoryKeychain::default()).unwrap();
        assert_eq!(target.endpoint.authority, "127.0.0.1:11434");
        assert_eq!(target.model, "small-model");
        assert!(target.secret.is_none());
    }

    #[test]
    fn a_remote_request_waits_for_consent_to_its_exact_address() {
        let keychain = MemoryKeychain::default();
        keychain.save(&Secret::new("fake-key").unwrap()).unwrap();
        let settings = remote();
        assert_eq!(
            Target::choose(&settings, None, &keychain).unwrap_err(),
            AssistantError::ConsentRequired {
                address: settings.remote_address.clone()
            }
        );
        assert!(matches!(
            Target::choose(&settings, Some("https://other.example.com/v1"), &keychain),
            Err(AssistantError::ConsentRequired { .. })
        ));
        let target = Target::choose(&settings, Some(&settings.remote_address), &keychain).unwrap();
        assert_eq!(target.secret.unwrap().expose(), "fake-key");
    }

    #[test]
    fn a_remote_request_without_a_key_or_model_is_refused_before_asking_for_consent() {
        let settings = remote();
        assert_eq!(
            Target::choose(&settings, None, &MemoryKeychain::default()).unwrap_err(),
            AssistantError::MissingKey
        );
        let unnamed = AssistantSettings {
            remote_model: String::from("  "),
            ..remote()
        };
        assert_eq!(
            Target::choose(&unnamed, None, &MemoryKeychain::default()).unwrap_err(),
            AssistantError::MissingModel
        );
    }

    #[test]
    fn a_local_provider_elsewhere_on_the_network_is_refused() {
        let settings = AssistantSettings {
            local_address: String::from("http://10.0.0.2:11434/v1"),
            local_model: String::from("small-model"),
            ..AssistantSettings::default()
        };
        assert_eq!(
            Target::choose(&settings, None, &MemoryKeychain::default()).unwrap_err(),
            AssistantError::InvalidAddress
        );
    }
}
