use anchor_lang::prelude::*;
use crate::errors::VaultError;
use crate::events::CredentialIssued;
use crate::state::{CredentialAccount, CredentialStatus, CredentialType, IssuerAccount};

#[derive(Accounts)]
#[instruction(doc_hash: [u8; 32], credential_type: CredentialType, encrypted_uri: String)]
pub struct IssueCredential<'info> {
    #[account(
        seeds = [b"issuer", authority.key().as_ref()],
        bump = issuer.bump,
        has_one = authority @ VaultError::UnauthorizedIssuer,
        constraint = issuer.is_active @ VaultError::IssuerInactive,
    )]
    pub issuer: Account<'info, IssuerAccount>,

    #[account(
        init,
        payer = authority,
        space = 8 + CredentialAccount::INIT_SPACE,
        seeds = [b"credential", doc_hash.as_ref()],
        bump
    )]
    pub credential: Account<'info, CredentialAccount>,

    #[account(mut)]
    pub authority: Signer<'info>,

    pub system_program: Program<'info, System>,
}

pub fn issue_credential_handler(
    ctx: Context<IssueCredential>,
    doc_hash: [u8; 32],
    credential_type: CredentialType,
    encrypted_uri: String,
) -> Result<()> {
    require!(
        !encrypted_uri.is_empty() && encrypted_uri.len() <= 128,
        VaultError::InvalidUri
    );

    let credential = &mut ctx.accounts.credential;
    let clock = Clock::get()?;

    credential.issuer = ctx.accounts.issuer.key();
    credential.doc_hash = doc_hash;
    credential.credential_type = credential_type;
    credential.status = CredentialStatus::Active;
    credential.encrypted_uri = encrypted_uri.clone();
    credential.issued_at = clock.unix_timestamp;
    credential.revoked_at = None;
    credential.bump = ctx.bumps.credential;

    emit!(CredentialIssued {
        issuer: ctx.accounts.issuer.key(),
        credential_pda: credential.key(),
        doc_hash,
        credential_type,
        encrypted_uri,
        issued_at: clock.unix_timestamp,
    });

    Ok(())
}
