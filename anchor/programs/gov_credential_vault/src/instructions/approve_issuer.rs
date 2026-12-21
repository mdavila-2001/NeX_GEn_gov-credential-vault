use anchor_lang::prelude::*;
use crate::errors::VaultError;
use crate::events::IssuerApproved;
use crate::state::{ConfigAccount, IssuerAccount, IssuerApproval};

/// Admin approves a registered issuer. The admin pays the rent of the approval PDA.
#[derive(Accounts)]
#[instruction(authority: Pubkey)]
pub struct ApproveIssuer<'info> {
    #[account(
        seeds = [b"config"],
        bump = config.bump,
        has_one = admin @ VaultError::Unauthorized,
    )]
    pub config: Account<'info, ConfigAccount>,

    /// The issuer must already exist (registered by its own authority).
    #[account(
        seeds = [b"issuer", authority.as_ref()],
        bump = issuer_account.bump,
    )]
    pub issuer_account: Account<'info, IssuerAccount>,

    #[account(
        init,
        payer = admin,
        space = 8 + IssuerApproval::INIT_SPACE,
        seeds = [b"approval", authority.as_ref()],
        bump
    )]
    pub approval: Account<'info, IssuerApproval>,

    #[account(mut)]
    pub admin: Signer<'info>,

    pub system_program: Program<'info, System>,
}

pub fn approve_issuer_handler(ctx: Context<ApproveIssuer>, authority: Pubkey) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let approval = &mut ctx.accounts.approval;
    approval.authority = authority;
    approval.approved_at = now;
    approval.revoked_at = 0;
    approval.bump = ctx.bumps.approval;

    emit!(IssuerApproved {
        authority,
        approved_at: now,
    });

    Ok(())
}
