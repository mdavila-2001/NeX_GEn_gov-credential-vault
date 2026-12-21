use anchor_lang::prelude::*;
use crate::errors::VaultError;
use crate::events::AdminProposed;
use crate::state::ConfigAccount;

/// Step 1 of the two-step admin transfer.
#[derive(Accounts)]
pub struct ProposeAdmin<'info> {
    #[account(
        mut,
        seeds = [b"config"],
        bump = config.bump,
        has_one = admin @ VaultError::Unauthorized,
    )]
    pub config: Account<'info, ConfigAccount>,

    pub admin: Signer<'info>,
}

pub fn propose_admin_handler(ctx: Context<ProposeAdmin>, new_admin: Pubkey) -> Result<()> {
    let config = &mut ctx.accounts.config;
    config.pending_admin = Some(new_admin);

    emit!(AdminProposed {
        admin: config.admin,
        new_admin,
    });

    Ok(())
}
