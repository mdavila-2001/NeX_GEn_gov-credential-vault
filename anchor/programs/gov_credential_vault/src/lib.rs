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
    /// Requires an admin-approved issuer (`IssuerApproval` in force).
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

    /// Creates the program configuration. Only the program upgrade authority can execute this.
    pub fn initialize_config(ctx: Context<InitializeConfig>, admin: Pubkey) -> Result<()> {
        instructions::initialize_config::initialize_config_handler(ctx, admin)
    }

    /// Admin approves a registered issuer so it can call `issue_credential`.
    pub fn approve_issuer(ctx: Context<ApproveIssuer>, authority: Pubkey) -> Result<()> {
        instructions::approve_issuer::approve_issuer_handler(ctx, authority)
    }

    /// Admin withdraws or reinstates an issuer approval (admin-controlled suspension).
    pub fn set_issuer_approval(ctx: Context<SetIssuerApproval>, approved: bool) -> Result<()> {
        instructions::set_issuer_approval::set_issuer_approval_handler(ctx, approved)
    }

    /// Admin proposes a successor (step 1 of 2).
    pub fn propose_admin(ctx: Context<ProposeAdmin>, new_admin: Pubkey) -> Result<()> {
        instructions::propose_admin::propose_admin_handler(ctx, new_admin)
    }

    /// Proposed admin accepts the role (step 2 of 2).
    pub fn accept_admin(ctx: Context<AcceptAdmin>) -> Result<()> {
        instructions::accept_admin::accept_admin_handler(ctx)
    }

    /// Revokes an existing credential. Only the issuing institution authority can execute this.
    pub fn revoke_credential(ctx: Context<RevokeCredential>) -> Result<()> {
        instructions::revoke_credential::revoke_credential_handler(ctx)
    }
}
