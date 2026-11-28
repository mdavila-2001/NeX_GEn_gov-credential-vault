use anchor_lang::prelude::*;
use crate::errors::VaultError;
use crate::events::CredentialRevoked;
use crate::state::{CredentialAccount, CredentialStatus};

#[derive(Accounts)]
pub struct RevokeCredential<'info> {
    #[account(
        mut,
        seeds = [b"credential", credential.doc_hash.as_ref()],
        bump = credential.bump,
        has_one = issuer @ VaultError::Unauthorized,
        constraint = credential.status == CredentialStatus::Active @ VaultError::AlreadyRevoked,
    )]
    pub credential: Account<'info, CredentialAccount>,

    pub issuer: Signer<'info>,
}

pub fn revoke_credential_handler(ctx: Context<RevokeCredential>) -> Result<()> {
    let credential = &mut ctx.accounts.credential;
    let clock = Clock::get()?;

    credential.status = CredentialStatus::Revoked;
    credential.revoked_at = clock.unix_timestamp;

    emit!(CredentialRevoked {
        doc_hash: credential.doc_hash,
        issuer: ctx.accounts.issuer.key(),
        revoked_at: clock.unix_timestamp,
    });

    Ok(())
}
