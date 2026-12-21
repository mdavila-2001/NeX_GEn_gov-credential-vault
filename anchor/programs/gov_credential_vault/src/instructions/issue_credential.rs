use anchor_lang::prelude::*;
use crate::errors::VaultError;
use crate::events::CredentialIssued;
use crate::state::{CredentialAccount, CredentialStatus, CredentialType, IssuerAccount, IssuerApproval};

#[derive(Accounts)]
#[instruction(doc_hash: [u8; 32], credential_type: CredentialType, encrypted_uri: String)]
pub struct IssueCredential<'info> {
    #[account(
        init,
        payer = authority,
        space = 8 + CredentialAccount::INIT_SPACE,
        seeds = [b"credential", doc_hash.as_ref()],
        bump
    )]
    pub credential: Account<'info, CredentialAccount>,

    #[account(
        seeds = [b"issuer", authority.key().as_ref()],
        bump = issuer_account.bump,
        has_one = authority @ VaultError::Unauthorized,
        constraint = issuer_account.is_active @ VaultError::IssuerInactive,
    )]
    pub issuer_account: Account<'info, IssuerAccount>,

    #[account(mut)]
    pub authority: Signer<'info>,

    pub system_program: Program<'info, System>,

    /// CHECK: PDA `["approval", authority]`. Validated by hand in the handler so a missing approval
    /// fails with `IssuerNotApproved` instead of the generic `AccountNotInitialized`.
    #[account(seeds = [b"approval", authority.key().as_ref()], bump)]
    pub issuer_approval: UncheckedAccount<'info>,
}

pub fn issue_credential_handler(
    ctx: Context<IssueCredential>,
    doc_hash: [u8; 32],
    credential_type: CredentialType,
    encrypted_uri: String,
) -> Result<()> {
    require!(
        !encrypted_uri.is_empty() && encrypted_uri.len() <= 128,
        VaultError::UriTooLong
    );

    IssuerApproval::require_in_force(
        &ctx.accounts.issuer_approval.to_account_info(),
        &ctx.accounts.authority.key(),
    )?;

    let credential = &mut ctx.accounts.credential;
    let clock = Clock::get()?;

    credential.doc_hash = doc_hash;
    credential.issuer = ctx.accounts.authority.key();
    credential.credential_type = credential_type;
    credential.encrypted_uri = encrypted_uri;
    credential.status = CredentialStatus::Active;
    credential.issued_at = clock.unix_timestamp;
    credential.revoked_at = 0;
    credential.bump = ctx.bumps.credential;

    emit!(CredentialIssued {
        doc_hash,
        issuer: ctx.accounts.authority.key(),
        credential_type,
        issued_at: clock.unix_timestamp,
    });

    Ok(())
}
