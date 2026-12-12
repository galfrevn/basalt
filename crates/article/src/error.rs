use crate::fetch::MAXIMUM_MEGABYTES;

#[derive(Debug, PartialEq, Eq, thiserror::Error)]
pub enum ArticleError {
    #[error("Only public web addresses can be read here.")]
    UnsupportedAddress,
    #[error("The page redirected too many times.")]
    TooManyRedirects,
    #[error("The site answered with status {0}.")]
    Status(u16),
    #[error("The link does not lead to a web page.")]
    NotHtml,
    #[error("The page is larger than {MAXIMUM_MEGABYTES} MB.")]
    TooLarge,
    #[error("The site could not be reached.")]
    Unreachable,
    #[error("No article was found on the page.")]
    Unreadable,
}
