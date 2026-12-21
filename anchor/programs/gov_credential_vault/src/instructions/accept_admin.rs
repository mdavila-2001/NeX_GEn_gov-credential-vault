use anchor_lang::prelude::*;
use crate::errors::VaultError;
use crate::events::AdminChanged;
use crate::state::ConfigAccount;

/// Step 2 of the two-step admin transfer: the proposed admin signs to take over.
#[derive(Accounts)]
pub struct AcceptAdmin<'info> {
    #[account(
        mut,
        seeds = [b"config"],
        bump = config.bump,
        constraint = config.pending_admin == Some(new_admin.key()) @ VaultError::Unauthorized,
    )]
    pub config: Account<'info, ConfigAccount>,

    pub new_admin: Signer<'info>,
}

pub fn accept_admin_handler(ctx: Context<AcceptAdmin>) -> Result<()> {
    let config = &mut ctx.accounts.config;
    let old_admin = config.admin;
    config.admin = ctx.accounts.new_admin.key();
    config.pending_admin = None;

    emit!(AdminChanged {
        old_admin,
        new_admin: config.admin,
    });

    Ok(())
}
