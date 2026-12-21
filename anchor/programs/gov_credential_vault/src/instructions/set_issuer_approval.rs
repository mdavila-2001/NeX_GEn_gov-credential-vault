use anchor_lang::prelude::*;
use crate::errors::VaultError;
use crate::events::IssuerApprovalChanged;
use crate::state::{ConfigAccount, IssuerApproval};

/// Admin withdraws (`approved = false`) or reinstates (`approved = true`) an issuer approval.
#[derive(Accounts)]
pub struct SetIssuerApproval<'info> {
    #[account(
        seeds = [b"config"],
        bump = config.bump,
        has_one = admin @ VaultError::Unauthorized,
    )]
    pub config: Account<'info, ConfigAccount>,

    #[account(
        mut,
        seeds = [b"approval", approval.authority.as_ref()],
        bump = approval.bump,
    )]
    pub approval: Account<'info, IssuerApproval>,

    pub admin: Signer<'info>,
}

pub fn set_issuer_approval_handler(ctx: Context<SetIssuerApproval>, approved: bool) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let approval = &mut ctx.accounts.approval;

    if approved {
        approval.revoked_at = 0;
    } else if approval.is_in_force() {
        // Keep the original withdrawal time if it is withdrawn twice.
        approval.revoked_at = now;
    }

    emit!(IssuerApprovalChanged {
        authority: approval.authority,
        approved,
        changed_at: now,
    });

    Ok(())
}
