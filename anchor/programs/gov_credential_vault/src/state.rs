use anchor_lang::prelude::*;

/// Authorized public institution allowed to issue and revoke credentials.
/// PDA seeds: ["issuer", authority]
#[account]
#[derive(InitSpace)]
pub struct IssuerAccount {
    /// Wallet that signs on behalf of the institution.
    pub authority: Pubkey,
    /// Institution category (MinEdu, University, SEGIP, Notary).
    pub institution_category: InstitutionCategory,
    /// Only active issuers can issue or revoke.
    pub is_active: bool,
    /// Official legal name, e.g. "Ministerio de Educacion - Bolivia".
    #[max_len(64)]
    pub legal_name: String,
    /// Canonical PDA bump.
    pub bump: u8,
}

/// Credential anchored on-chain. Zero PII: only the document hash is stored.
/// PDA seeds: ["credential", doc_hash]
#[account]
#[derive(InitSpace)]
pub struct CredentialAccount {
    /// IssuerAccount PDA that emitted this credential.
    pub issuer: Pubkey,
    /// SHA-256 digest of the original document (32 bytes).
    pub doc_hash: [u8; 32],
    /// Document type.
    pub credential_type: CredentialType,
    /// Lifecycle status.
    pub status: CredentialStatus,
    /// Pointer to the client-side encrypted backup (Supabase Storage / IPFS).
    #[max_len(128)]
    pub encrypted_uri: String,
    /// Unix timestamp of issuance.
    pub issued_at: i64,
    /// Unix timestamp of revocation, if revoked.
    pub revoked_at: Option<i64>,
    /// Canonical PDA bump.
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace, Debug)]
pub enum InstitutionCategory {
    MinistryOfEducation,
    University,
    Segip,
    Notary,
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
