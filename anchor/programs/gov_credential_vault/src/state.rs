use anchor_lang::prelude::*;

/// Authorized public institution allowed to issue and revoke credentials.
/// PDA seeds: ["issuer", authority]
/// Space: 8 + 32 + 1 + (4 + 64) + 1 + 1 = 111 bytes
#[account]
#[derive(InitSpace)]
pub struct IssuerAccount {
    /// Wallet that signs on behalf of the institution.
    pub authority: Pubkey,
    /// Institution category (MinEdu, University, Segip).
    pub category: InstitutionCategory,
    /// Official legal name, e.g. "Ministerio de Educacion - Bolivia".
    #[max_len(64)]
    pub name: String,
    /// Only active issuers can issue credentials.
    pub is_active: bool,
    /// Canonical PDA bump.
    pub bump: u8,
}

/// Credential anchored on-chain. Zero PII: only the document hash is stored.
/// PDA seeds: ["credential", doc_hash]
/// Space: 8 + 32 + 32 + 1 + (4 + 128) + 1 + 8 + 8 + 1 = 223 bytes
#[account]
#[derive(InitSpace)]
pub struct CredentialAccount {
    /// SHA-256 digest of the original document (32 bytes, offset 8).
    pub doc_hash: [u8; 32],
    /// Authority wallet Pubkey of the issuing institution (offset 40 for memcmp).
    pub issuer: Pubkey,
    /// Document type.
    pub credential_type: CredentialType,
    /// Pointer to the client-side encrypted backup (Supabase Storage / IPFS).
    #[max_len(128)]
    pub encrypted_uri: String,
    /// Lifecycle status (Active or Revoked).
    pub status: CredentialStatus,
    /// Unix timestamp of issuance (seconds).
    pub issued_at: i64,
    /// Unix timestamp of revocation (seconds), or 0 while active.
    pub revoked_at: i64,
    /// Canonical PDA bump.
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace, Debug)]
pub enum InstitutionCategory {
    MinEdu,
    University,
    Segip,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace, Debug)]
pub enum CredentialType {
    AcademicDegree,
    BaccalaureateDiploma,
    SegipCertificate,
    PropertyTitle,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace, Debug)]
pub enum CredentialStatus {
    Active,
    Revoked,
}
