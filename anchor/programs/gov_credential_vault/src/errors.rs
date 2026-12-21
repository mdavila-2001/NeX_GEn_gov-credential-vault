use anchor_lang::prelude::*;

#[error_code]
pub enum VaultError {
    #[msg("Issuer Inactive: The issuing institution is inactive or suspended.")]
    IssuerInactive,

    #[msg("Already Revoked: This credential has already been revoked.")]
    AlreadyRevoked,

    #[msg("URI Too Long: The encrypted document storage URI is empty or exceeds 128 bytes.")]
    UriTooLong,

    #[msg("Name Too Long: Institution legal name is empty or exceeds 64 bytes.")]
    NameTooLong,

    #[msg("Unauthorized: The signer does not have authority to operate this account or document.")]
    Unauthorized,

    #[msg("Issuer Not Approved: The issuer has no approval in force from the program administrator.")]
    IssuerNotApproved,
}
