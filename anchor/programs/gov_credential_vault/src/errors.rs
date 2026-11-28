use anchor_lang::prelude::*;

#[error_code]
pub enum VaultError {
    #[msg("Unauthorized: The signer does not have authority to operate this account or document.")]
    UnauthorizedIssuer,

    #[msg("Issuer Inactive: The issuing institution is inactive or suspended.")]
    IssuerInactive,

    #[msg("Already Revoked: This credential has already been revoked.")]
    AlreadyRevoked,

    #[msg("Invalid URI: The encrypted document storage URI is empty or exceeds 128 bytes.")]
    InvalidUri,

    #[msg("Invalid Name: Institution legal name is empty or exceeds 64 bytes.")]
    InvalidName,
}
