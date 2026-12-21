use anchor_lang::prelude::*;
use crate::state::{CredentialType, InstitutionCategory};

#[event]
pub struct IssuerRegistered {
    pub authority: Pubkey,
    pub category: InstitutionCategory,
    pub name: String,
}

#[event]
pub struct IssuerStatusUpdated {
    pub authority: Pubkey,
    pub is_active: bool,
}

#[event]
pub struct CredentialIssued {
    pub doc_hash: [u8; 32],
    pub issuer: Pubkey,
    pub credential_type: CredentialType,
    pub issued_at: i64,
}

#[event]
pub struct CredentialRevoked {
    pub doc_hash: [u8; 32],
    pub issuer: Pubkey,
    pub revoked_at: i64,
}

#[event]
pub struct IssuerApproved {
    pub authority: Pubkey,
    pub approved_at: i64,
}

#[event]
pub struct IssuerApprovalChanged {
    pub authority: Pubkey,
    pub approved: bool,
    pub changed_at: i64,
}

#[event]
pub struct AdminProposed {
    pub admin: Pubkey,
    pub new_admin: Pubkey,
}

#[event]
pub struct AdminChanged {
    pub old_admin: Pubkey,
    pub new_admin: Pubkey,
}
