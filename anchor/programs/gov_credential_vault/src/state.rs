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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn account_space_and_discriminators_match_contract() {
        assert_eq!(8 + IssuerAccount::INIT_SPACE, 111);
        assert_eq!(8 + CredentialAccount::INIT_SPACE, 223);
        assert_eq!(
            IssuerAccount::DISCRIMINATOR,
            [126, 234, 14, 239, 71, 204, 88, 61]
        );
        assert_eq!(
            CredentialAccount::DISCRIMINATOR,
            [163, 33, 82, 244, 191, 35, 220, 78]
        );
    }

    #[test]
    fn credential_borsh_layout_places_issuer_at_offset_40() {
        let authority = Pubkey::new_from_array([7u8; 32]);
        let doc_hash = [3u8; 32];
        let cred = CredentialAccount {
            doc_hash,
            issuer: authority,
            credential_type: CredentialType::SegipCertificate,
            encrypted_uri: "credentials/test.enc".to_string(),
            status: CredentialStatus::Active,
            issued_at: 1_700_000_000,
            revoked_at: 0,
            bump: 254,
        };

        let mut buf = Vec::with_capacity(223);
        cred.try_serialize(&mut buf).expect("serialize credential");

        assert_eq!(&buf[0..8], CredentialAccount::DISCRIMINATOR);
        assert_eq!(&buf[8..40], &doc_hash);
        assert_eq!(&buf[40..72], authority.as_ref());
        assert_eq!(buf[72], CredentialType::SegipCertificate as u8);
        assert!(buf.len() <= 223);

        let mut slice = buf.as_slice();
        let decoded = CredentialAccount::try_deserialize(&mut slice).expect("deserialize");
        assert_eq!(decoded.issuer, authority);
        assert_eq!(decoded.doc_hash, doc_hash);
        assert_eq!(decoded.credential_type, CredentialType::SegipCertificate);
        assert_eq!(decoded.revoked_at, 0);
    }
}
