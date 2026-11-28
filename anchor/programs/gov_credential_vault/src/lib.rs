use anchor_lang::prelude::*;

pub mod errors;
pub mod events;
pub mod instructions;
pub mod state;

use instructions::*;
use state::{CredentialType, InstitutionCategory};

// Placeholder until `anchor keys sync` or Solana Playground deploy in commit 5.
declare_id!("11111111111111111111111111111111");

#[program]
pub mod gov_credential_vault {
    use super::*;

    /// Registers a governmental or academic institution as an authorized issuer.
    pub fn register_issuer(
        ctx: Context<RegisterIssuer>,
        legal_name: String,
        institution_category: InstitutionCategory,
    ) -> Result<()> {
        instructions::register_issuer::register_issuer_handler(ctx, legal_name, institution_category)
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
