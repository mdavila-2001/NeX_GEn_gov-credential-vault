use anchor_lang::prelude::*;
use crate::errors::VaultError;
use crate::events::CredentialRevoked;
use crate::state::{CredentialAccount, CredentialStatus, IssuerAccount};

#[derive(Accounts)]
pub struct RevokeCredential<'info> {
    #[account(
        seeds = [b"issuer", authority.key().as_ref()],
        bump = issuer.bump,
        has_one = authority @ VaultError::UnauthorizedIssuer,
        constraint = issuer.is_active @ VaultError::IssuerInactive,
    )]
    pub issuer: Account<'info, IssuerAccount>,

    #[account(
        mut,
        seeds = [b"credential", credential.doc_hash.as_ref()],
        bump = credential.bump,
        constraint = credential.issuer == issuer.key() @ VaultError::UnauthorizedIssuer,
        constraint = credential.status != CredentialStatus::Revoked @ VaultError::AlreadyRevoked,
    )]
    pub credential: Account<'info, CredentialAccount>,

    pub authority: Signer<'info>,
}

pub fn revoke_credential_handler(ctx: Context<RevokeCredential>) -> Result<()> {
    let credential = &mut ctx.accounts.credential;
    let clock = Clock::get()?;

    credential.status = CredentialStatus::Revoked;
    credential.revoked_at = Some(clock.unix_timestamp);

    emit!(CredentialRevoked {
        issuer: ctx.accounts.issuer.key(),
        credential_pda: credential.key(),
        doc_hash: credential.doc_hash,
        revoked_at: clock.unix_timestamp,
    });

    Ok(())
}
