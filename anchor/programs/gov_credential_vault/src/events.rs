use anchor_lang::prelude::*;
use crate::state::{CredentialType, InstitutionCategory};

#[event]
pub struct IssuerRegistered {
    pub authority: Pubkey,
    pub issuer_pda: Pubkey,
    pub legal_name: String,
    pub institution_category: InstitutionCategory,
    pub registered_at: i64,
}

#[event]
pub struct CredentialIssued {
    pub issuer: Pubkey,
    pub credential_pda: Pubkey,
    pub doc_hash: [u8; 32],
    pub credential_type: CredentialType,
    pub encrypted_uri: String,
    pub issued_at: i64,
}

#[event]
pub struct CredentialRevoked {
    pub issuer: Pubkey,
    pub credential_pda: Pubkey,
    pub doc_hash: [u8; 32],
    pub revoked_at: i64,
}
