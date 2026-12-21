use anchor_lang::prelude::*;
use crate::errors::VaultError;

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

/// Program-wide configuration: who may approve issuers.
/// PDA seeds: ["config"]
/// Space: 8 + 32 + (1 + 32) + 1 = 74 bytes
#[account]
#[derive(InitSpace)]
pub struct ConfigAccount {
    /// Administrator allowed to approve / suspend issuers (use a multisig in production).
    pub admin: Pubkey,
    /// Proposed successor; becomes `admin` once it signs `accept_admin`.
    pub pending_admin: Option<Pubkey>,
    /// Canonical PDA bump.
    pub bump: u8,
}

/// Admin approval that lets an issuer authority call `issue_credential`.
/// Kept in its own PDA so `IssuerAccount` / `CredentialAccount` layouts stay untouched.
/// PDA seeds: ["approval", authority]
/// Space: 8 + 32 + 8 + 8 + 1 = 57 bytes
#[account]
#[derive(InitSpace)]
pub struct IssuerApproval {
    /// Issuer authority wallet this approval belongs to.
    pub authority: Pubkey,
    /// Unix timestamp of the first approval (seconds).
    pub approved_at: i64,
    /// Unix timestamp the approval was withdrawn (seconds), or 0 while in force.
    pub revoked_at: i64,
    /// Canonical PDA bump.
    pub bump: u8,
}

impl IssuerApproval {
    /// An approval is in force while it has not been withdrawn.
    pub fn is_in_force(&self) -> bool {
        self.revoked_at == 0
    }

    /// Validates the (unchecked) approval account passed to `issue_credential`:
    /// owned by this program, correct discriminator, belongs to `authority` and still in force.
    pub fn require_in_force(info: &AccountInfo, authority: &Pubkey) -> Result<()> {
        require_keys_eq!(*info.owner, crate::ID, VaultError::IssuerNotApproved);
        let data = info.try_borrow_data()?;
        let mut slice: &[u8] = &data;
        let approval = IssuerApproval::try_deserialize(&mut slice)
            .map_err(|_| error!(VaultError::IssuerNotApproved))?;
        require_keys_eq!(approval.authority, *authority, VaultError::IssuerNotApproved);
        require!(approval.is_in_force(), VaultError::IssuerNotApproved);
        Ok(())
    }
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
    fn v2_account_space_and_discriminators_match_design() {
        assert_eq!(8 + ConfigAccount::INIT_SPACE, 74);
        assert_eq!(8 + IssuerApproval::INIT_SPACE, 57);
        assert_eq!(
            ConfigAccount::DISCRIMINATOR,
            [189, 255, 97, 70, 186, 189, 24, 102]
        );
        assert_eq!(
            IssuerApproval::DISCRIMINATOR,
            [213, 122, 197, 171, 200, 192, 85, 127]
        );
    }

    #[test]
    fn existing_account_layouts_are_unchanged_by_v2() {
        // docs/diseno-aprobacion-emisores-onchain.md §2: layouts v1 must not move.
        assert_eq!(8 + IssuerAccount::INIT_SPACE, 111);
        assert_eq!(8 + CredentialAccount::INIT_SPACE, 223);
    }

    #[test]
    fn approval_in_force_until_revoked() {
        let mut approval = IssuerApproval {
            authority: Pubkey::new_from_array([9u8; 32]),
            approved_at: 1_700_000_000,
            revoked_at: 0,
            bump: 253,
        };
        assert!(approval.is_in_force());
        approval.revoked_at = 1_700_000_100;
        assert!(!approval.is_in_force());
    }

    #[test]
    fn config_borsh_roundtrip_with_and_without_pending_admin() {
        let admin = Pubkey::new_from_array([1u8; 32]);
        let next = Pubkey::new_from_array([2u8; 32]);
        for pending in [None, Some(next)] {
            let cfg = ConfigAccount { admin, pending_admin: pending, bump: 255 };
            let mut buf = Vec::new();
            cfg.try_serialize(&mut buf).expect("serialize config");
            assert_eq!(&buf[0..8], ConfigAccount::DISCRIMINATOR);
            assert!(buf.len() <= 74);
            let decoded = ConfigAccount::try_deserialize(&mut buf.as_slice()).expect("deserialize");
            assert_eq!(decoded.admin, admin);
            assert_eq!(decoded.pending_admin, pending);
        }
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
