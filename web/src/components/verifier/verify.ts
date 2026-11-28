/**
 * Lógica de decisión del verificador público (pura, sin React).
 * Recibe el repositorio y la API por parámetro para poder probarla con los mocks.
 */
import { toHex } from "@/lib/crypto";
import type { VaultApi } from "@/lib/api/client";
import type { CredentialRepository } from "@/lib/solana/repository";
import {
  CREDENTIAL_TYPE_LABELS,
  CredentialStatus,
  type CredentialRecord,
  type VerificationResult,
} from "@/types/credential";

interface OutcomeBase {
  docHashHex: string;
}

export type VerificationOutcome =
  | (OutcomeBase & { status: "TAMPERED" })
  | (OutcomeBase & CredentialDetails & { status: "VALID" })
  | (OutcomeBase & CredentialDetails & { status: "REVOKED"; revokedAt: Date });

export interface CredentialDetails {
  /** Dirección de la PDA de la credencial. */
  pda: string;
  credentialTypeLabel: string;
  issuerAddress: string;
  /** Nombre legal de la institución, o la dirección abreviada si no hay perfil. */
  issuerName: string;
  issuedAt: Date;
}

export function shortAddress(addr: string): string {
  return addr.length > 12 ? `${addr.slice(0, 4)}…${addr.slice(-4)}` : addr;
}

const fromUnixSeconds = (s: bigint) => new Date(Number(s) * 1000);

async function resolveIssuerName(api: VaultApi, issuer: string): Promise<string> {
  try {
    const profile = await api.getIssuerProfile(issuer);
    const name = profile?.legal_name.trim();
    if (name) return name;
  } catch {
    // La API de la Capa 3 es opcional para verificar: se usa la dirección.
  }
  return shortAddress(issuer);
}

function typeLabel(record: CredentialRecord): string {
  return CREDENTIAL_TYPE_LABELS[record.account.credentialType] ?? "Credencial";
}

/** Consulta Solana por el hash y decide el veredicto. Lanza si falla la consulta on-chain. */
export async function verifyDocHash(
  docHash: Uint8Array,
  deps: { repo: CredentialRepository; api: VaultApi },
): Promise<VerificationOutcome> {
  const docHashHex = toHex(docHash);
  const record = await deps.repo.getCredential(docHash);
  if (!record) return { status: "TAMPERED", docHashHex };

  const { account } = record;
  const details: CredentialDetails = {
    pda: record.address,
    credentialTypeLabel: typeLabel(record),
    issuerAddress: account.issuer,
    issuerName: await resolveIssuerName(deps.api, account.issuer),
    issuedAt: fromUnixSeconds(account.issuedAt),
  };

  if (account.status === CredentialStatus.Revoked) {
    return { ...details, docHashHex, status: "REVOKED", revokedAt: fromUnixSeconds(account.revokedAt) };
  }
  return { ...details, docHashHex, status: "VALID" };
}

export function toVerificationResult(outcome: VerificationOutcome): VerificationResult {
  return outcome.status;
}

/** Registra el resultado sin bloquear ni propagar errores (fire-and-forget). */
export function logOutcome(outcome: VerificationOutcome, api: VaultApi): void {
  try {
    void api
      .logVerification({
        doc_hash_hex: outcome.docHashHex,
        credential_type: outcome.status === "TAMPERED" ? null : outcome.credentialTypeLabel,
        verification_result: toVerificationResult(outcome),
      })
      .catch(() => {});
  } catch {
    // ignorado a propósito
  }
}

export function isPdf(file: File): boolean {
  return file.type === "application/pdf" || /\.pdf$/i.test(file.name);
}
