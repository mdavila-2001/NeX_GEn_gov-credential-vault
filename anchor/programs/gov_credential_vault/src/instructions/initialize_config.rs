use anchor_lang::prelude::*;
use crate::errors::VaultError;
use crate::state::ConfigAccount;

/// Creates the program configuration. Only the program's upgrade authority may call it, so nobody
/// can claim the admin role by racing the deployer.
#[derive(Accounts)]
#[instruction(admin: Pubkey)]
pub struct InitializeConfig<'info> {
    #[account(
        init,
        payer = authority,
        space = 8 + ConfigAccount::INIT_SPACE,
        seeds = [b"config"],
        bump
    )]
    pub config: Account<'info, ConfigAccount>,

    #[account(mut)]
    pub authority: Signer<'info>,

    #[account(constraint = program.programdata_address()? == Some(program_data.key()) @ VaultError::Unauthorized)]
    pub program: Program<'info, crate::program::GovCredentialVault>,

    #[account(constraint = program_data.upgrade_authority_address == Some(authority.key()) @ VaultError::Unauthorized)]
    pub program_data: Account<'info, ProgramData>,

    pub system_program: Program<'info, System>,
}

pub fn initialize_config_handler(ctx: Context<InitializeConfig>, admin: Pubkey) -> Result<()> {
    let config = &mut ctx.accounts.config;
    config.admin = admin;
    config.pending_admin = None;
    config.bump = ctx.bumps.config;
    Ok(())
}
