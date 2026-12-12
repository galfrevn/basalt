const OFFSET: u128 = 0x6c62_272e_07bb_0142_62b8_2175_6295_c58d;
const PRIME: u128 = 0x0000_0000_0100_0000_0000_0000_0000_013b;
const PARTIAL: &str = ".partial";

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub(crate) struct Key(u128);

impl Key {
    pub(crate) fn of(address: &str) -> Self {
        Self(address.bytes().fold(OFFSET, |hash, byte| {
            (hash ^ u128::from(byte)).wrapping_mul(PRIME)
        }))
    }

    pub(crate) fn parse(file_name: &str) -> Option<Self> {
        let is_hexadecimal = file_name.len() == 32
            && file_name
                .bytes()
                .all(|byte| byte.is_ascii_digit() || (b'a'..=b'f').contains(&byte));
        is_hexadecimal
            .then(|| u128::from_str_radix(file_name, 16).ok().map(Self))
            .flatten()
    }

    pub(crate) fn is_partial(file_name: &str) -> bool {
        file_name.ends_with(PARTIAL)
    }

    pub(crate) fn file_name(self) -> String {
        format!("{:032x}", self.0)
    }

    pub(crate) fn partial_name(self) -> String {
        format!("{:032x}{PARTIAL}", self.0)
    }
}
