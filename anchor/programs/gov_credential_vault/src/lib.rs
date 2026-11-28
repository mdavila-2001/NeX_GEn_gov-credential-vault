use anchor_lang::prelude::*;

pub mod errors;
pub mod events;
pub mod instructions;
pub mod state;

use instructions::*;
use state::{CredentialType, InstitutionCategory};

declare_id!("3Z5F3GtxhGVSNFvPJyWisd1aqYoLDaUBTtjKKsMqh4ko");

#[program]
pub mod gov_credential_vault {
    use super::*;

    /// Registers a governmental or academic institution as an authorized issuer.
    pub fn register_issuer(
        ctx: Context<RegisterIssuer>,
        category: InstitutionCategory,
        name: String,
    ) -> Result<()> {
        instructions::register_issuer::register_issuer_handler(ctx, category, name)
    }

    /// Activates or suspends an existing issuer account.
    pub fn set_issuer_status(ctx: Context<SetIssuerStatus>, is_active: bool) -> Result<()> {
        instructions::set_issuer_status::set_issuer_status_handler(ctx, is_active)
    }

    /// Issues an immutable credential with a 32-byte SHA-256 document hash (Zero-PII on-chain).
    pub fn issue_credential(
        ctx: Context<IssueCredential>,
        doc_hash: [u8; 32],
        credential_type: CredentialType,
        encrypted_uri: String,
    ) -> Result<()> {
        instructions::issue_credential::issue_credential_handler(
            ctx,
            doc_hash,
            credential_type,
            encrypted_uri,
        )
    }

    /// Revokes an existing credential. Only the issuing institution authority can execute this.
    pub fn revoke_credential(ctx: Context<RevokeCredential>) -> Result<()> {
        instructions::revoke_credential::revoke_credential_handler(ctx)
    }
}
