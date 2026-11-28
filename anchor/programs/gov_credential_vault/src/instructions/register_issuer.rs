use anchor_lang::prelude::*;
use crate::errors::VaultError;
use crate::events::IssuerRegistered;
use crate::state::{InstitutionCategory, IssuerAccount};

#[derive(Accounts)]
#[instruction(category: InstitutionCategory, name: String)]
pub struct RegisterIssuer<'info> {
    #[account(
        init,
        payer = authority,
        space = 8 + IssuerAccount::INIT_SPACE,
        seeds = [b"issuer", authority.key().as_ref()],
        bump
    )]
    pub issuer: Account<'info, IssuerAccount>,

    #[account(mut)]
    pub authority: Signer<'info>,

    pub system_program: Program<'info, System>,
}

pub fn register_issuer_handler(
    ctx: Context<RegisterIssuer>,
    category: InstitutionCategory,
    name: String,
) -> Result<()> {
    require!(!name.is_empty() && name.len() <= 64, VaultError::NameTooLong);

    let issuer = &mut ctx.accounts.issuer;
    issuer.authority = ctx.accounts.authority.key();
    issuer.category = category;
    issuer.name = name.clone();
    issuer.is_active = true;
    issuer.bump = ctx.bumps.issuer;

    emit!(IssuerRegistered {
        authority: ctx.accounts.authority.key(),
        category,
        name,
    });

    Ok(())
}
