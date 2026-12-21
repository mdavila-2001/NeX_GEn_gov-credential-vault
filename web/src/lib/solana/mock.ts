/**
 * Simulación del programa `gov_credential_vault` para desarrollar la UI sin Capa 2.
 * Reproduce las mismas reglas que Rust: `init` único por doc_hash, emisor activo,
 * `has_one = issuer` y no revocar dos veces. Las cuentas se guardan codificadas en Borsh
 * (mismo formato que on-chain) para ejercitar los codecs.
 */
import { address, getBase58Decoder, getBase64Decoder, getBase64Encoder, type Address } from "@solana/kit";
import {
  CredentialStatus,
  InstitutionCategory,
  type CredentialRecord,
  type IssuerAccount,
  type IssuerApprovalAccount,
} from "@/types/credential";
import { readJson, writeJson } from "../mock-store";
import { decodeCredentialAccount, encodeCredentialAccount } from "./codecs";
import { compareByIssuedAtDesc } from "./ordering";
import { deriveCredentialPda } from "./pda";
import { VaultError, type CredentialRepository, type TxResult } from "./repository";
import { MAX_ENCRYPTED_URI_LEN } from "@/types/credential";

/** Autoridad emisora usada cuando no hay wallet conectada en modo mock. */
export const MOCK_AUTHORITY: Address = address("US517G5965aydkZ46HS38QLi7UQiSojurfbQfKCELFx");

const CREDENTIALS_KEY = "credentials";
const ISSUERS_KEY = "issuers";
const APPROVALS_KEY = "approvals";

type StoredApproval = Omit<IssuerApprovalAccount, "authority" | "approvedAt" | "revokedAt"> & {
  approvedAt: string;
  revokedAt: string;
};

type StoredIssuer = Omit<IssuerAccount, "authority">;

function loadCredentials(): Record<string, string> {
  return readJson<Record<string, string>>(CREDENTIALS_KEY, {});
}

function saveCredential(pda: Address, data: Uint8Array) {
  const all = loadCredentials();
  all[pda] = getBase64Decoder().decode(data);
  writeJson(CREDENTIALS_KEY, all);
}

function decodeStored(b64: string) {
  return decodeCredentialAccount(new Uint8Array(getBase64Encoder().encode(b64)));
}

function fakeSignature(): string {
  const bytes = new Uint8Array(64);
  crypto.getRandomValues(bytes);
  return getBase58Decoder().decode(bytes);
}

/**
 * Por defecto TODA wallet es una institución activa "Institución Demo" (para poder probar).
 * Usa `setMockIssuer` para simular instituciones suspendidas o no registradas.
 */
export function setMockIssuer(authority: Address, issuer: Partial<StoredIssuer> | null): void {
  const all = readJson<Record<string, StoredIssuer | null>>(ISSUERS_KEY, {});
  all[authority] = issuer === null ? null : { ...defaultIssuer(), ...issuer };
  writeJson(ISSUERS_KEY, all);
}

/**
 * Por defecto TODA wallet tiene una aprobación vigente (como el emisor activo por defecto).
 * `setMockApproval(wallet, null)` simula un emisor sin aprobar; `{ revoked: true }`, una aprobación retirada.
 */
export function setMockApproval(authority: Address, approval: null | { revoked: boolean }): void {
  const all = readJson<Record<string, StoredApproval | null>>(APPROVALS_KEY, {});
  all[authority] =
    approval === null
      ? null
      : { approvedAt: "1", revokedAt: approval.revoked ? "2" : "0", bump: 255 };
  writeJson(APPROVALS_KEY, all);
}

function defaultIssuer(): StoredIssuer {
  return { category: InstitutionCategory.University, name: "Institución Demo (mock)", isActive: true, bump: 255 };
}

export function createMockRepository(): CredentialRepository {
  const nowSecs = () => BigInt(Math.floor(Date.now() / 1000));

  const repo: CredentialRepository = {
    mode: "mock",

    async getCredential(docHash) {
      const { address: pda } = await deriveCredentialPda(docHash);
      const stored = loadCredentials()[pda];
      return stored ? { address: pda, account: decodeStored(stored) } : null;
    },

    async getIssuer(authority) {
      const all = readJson<Record<string, StoredIssuer | null>>(ISSUERS_KEY, {});
      const issuer = authority in all ? all[authority] : defaultIssuer();
      return issuer ? { authority, ...issuer } : null;
    },

    async getApproval(authority) {
      const all = readJson<Record<string, StoredApproval | null>>(APPROVALS_KEY, {});
      const stored = authority in all ? all[authority] : { approvedAt: "1", revokedAt: "0", bump: 255 };
      if (!stored) return null;
      return {
        authority,
        approvedAt: BigInt(stored.approvedAt),
        revokedAt: BigInt(stored.revokedAt),
        bump: stored.bump,
      };
    },

    async listByIssuer(issuer): Promise<CredentialRecord[]> {
      return Object.entries(loadCredentials())
        .map(([pda, b64]) => ({ address: pda as Address, account: decodeStored(b64) }))
        .filter((r) => r.account.issuer === issuer)
        .sort(compareByIssuedAtDesc);
    },

    async issueCredential({ signer, docHash, credentialType, encryptedUri }): Promise<TxResult> {
      const issuer = await repo.getIssuer(signer.address);
      if (!issuer) throw new VaultError("IssuerNotRegistered", "La institución no está registrada");
      if (!issuer.isActive) throw new VaultError("IssuerInactive", "La institución está suspendida");
      const approval = await repo.getApproval(signer.address);
      if (!approval || approval.revokedAt !== 0n) {
        throw new VaultError("IssuerNotApproved", "El administrador no aprobó a esta institución");
      }
      if (new TextEncoder().encode(encryptedUri).length > MAX_ENCRYPTED_URI_LEN)
        throw new VaultError("UriTooLong", "encrypted_uri supera 128 bytes");
      const { address: pda, bump } = await deriveCredentialPda(docHash);
      if (loadCredentials()[pda]) throw new VaultError("AlreadyIssued", "Este documento ya fue registrado");
      saveCredential(
        pda,
        encodeCredentialAccount({
          docHash,
          issuer: signer.address,
          credentialType,
          encryptedUri,
          status: CredentialStatus.Active,
          issuedAt: nowSecs(),
          revokedAt: 0n,
          bump,
        }),
      );
      return { signature: fakeSignature(), credentialAddress: pda };
    },

    async revokeCredential({ signer, docHash }): Promise<TxResult> {
      const record = await repo.getCredential(docHash);
      if (!record) throw new VaultError("NotFound", "Credencial inexistente");
      if (record.account.issuer !== signer.address)
        throw new VaultError("Unauthorized", "Sólo la institución emisora puede revocar");
      if (record.account.status === CredentialStatus.Revoked)
        throw new VaultError("AlreadyRevoked", "La credencial ya fue revocada");
      saveCredential(
        record.address,
        encodeCredentialAccount({ ...record.account, status: CredentialStatus.Revoked, revokedAt: nowSecs() }),
      );
      return { signature: fakeSignature(), credentialAddress: record.address };
    },
  };
  return repo;
}
