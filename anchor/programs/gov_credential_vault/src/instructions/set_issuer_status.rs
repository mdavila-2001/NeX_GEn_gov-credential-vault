use anchor_lang::prelude::*;
use crate::errors::VaultError;
use crate::events::IssuerStatusUpdated;
use crate::state::IssuerAccount;

#[derive(Accounts)]
pub struct SetIssuerStatus<'info> {
    #[account(
        mut,
        seeds = [b"issuer", authority.key().as_ref()],
        bump = issuer.bump,
        has_one = authority @ VaultError::Unauthorized,
    )]
    pub issuer: Account<'info, IssuerAccount>,

    pub authority: Signer<'info>,
}

pub fn set_issuer_status_handler(ctx: Context<SetIssuerStatus>, is_active: bool) -> Result<()> {
    let issuer = &mut ctx.accounts.issuer;
    issuer.is_active = is_active;

    emit!(IssuerStatusUpdated {
        authority: ctx.accounts.authority.key(),
        is_active,
    });

    Ok(())
}
