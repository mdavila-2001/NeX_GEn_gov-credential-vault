use anchor_lang::prelude::*;
use crate::errors::VaultError;
use crate::events::IssuerRegistered;
use crate::state::{InstitutionCategory, IssuerAccount};

#[derive(Accounts)]
#[instruction(legal_name: String, institution_category: InstitutionCategory)]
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
    legal_name: String,
    institution_category: InstitutionCategory,
) -> Result<()> {
    require!(
        !legal_name.is_empty() && legal_name.len() <= 64,
        VaultError::InvalidName
    );

    let issuer = &mut ctx.accounts.issuer;
    issuer.authority = ctx.accounts.authority.key();
    issuer.institution_category = institution_category;
    issuer.is_active = true;
    issuer.legal_name = legal_name.clone();
    issuer.bump = ctx.bumps.issuer;

    emit!(IssuerRegistered {
        authority: ctx.accounts.authority.key(),
        issuer_pda: issuer.key(),
        legal_name,
        institution_category,
        registered_at: Clock::get()?.unix_timestamp,
    });

    Ok(())
}
