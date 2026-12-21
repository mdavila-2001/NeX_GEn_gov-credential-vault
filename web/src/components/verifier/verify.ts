/**
 * Lógica de decisión del verificador público (pura, sin React).
 * Recibe el repositorio y la API por parámetro para poder probarla con los mocks.
 */
import { toHex } from "@/lib/crypto";
import type { VaultApi } from "@/lib/api/client";
import { REQUIRE_ISSUER_APPROVAL } from "@/lib/solana/config";
import { isApprovalInForce } from "@/lib/solana/approval";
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

/**
 * `UNVERIFIED_ISSUER`: la huella existe on-chain, pero quien la emitió no figura como institución
 * verificada en el directorio oficial (`issuers.is_verified`). El registro de emisores del programa
 * es abierto, así que una PDA por sí sola NO prueba autenticidad institucional (C-01). También se usa
 * cuando el emisor está suspendido on-chain (`IssuerAccount.is_active = false`), no tiene cuenta o, con el
 * programa v2, no cuenta con una `IssuerApproval` vigente del administrador.
 */
export type UnverifiedReason = "not-in-directory" | "suspended" | "not-approved";

export type VerificationOutcome =
  | (OutcomeBase & { status: "TAMPERED" })
  | (OutcomeBase & CredentialDetails & { status: "UNVERIFIED_ISSUER"; reason: UnverifiedReason })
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

export interface IssuerTrust {
  name: string;
  verified: boolean;
}

/** Consulta el directorio oficial. Falla cerrado: sin respuesta, el emisor se trata como no verificado. */
export async function resolveIssuerTrust(api: VaultApi, issuer: string): Promise<IssuerTrust> {
  const fallback: IssuerTrust = { name: shortAddress(issuer), verified: false };
  const profile = await api.getIssuerProfile(issuer).catch(() => null);
  if (!profile) return fallback;
  return { name: profile.legal_name.trim() || fallback.name, verified: profile.is_verified === true };
}

function typeLabel(record: CredentialRecord): string {
  return CREDENTIAL_TYPE_LABELS[record.account.credentialType] ?? "Credencial";
}

/** Consulta Solana por el hash y decide el veredicto. Lanza si falla la consulta on-chain. */
export async function verifyDocHash(
  docHash: Uint8Array,
  deps: { repo: CredentialRepository; api: VaultApi; requireApproval?: boolean },
): Promise<VerificationOutcome> {
  const requireApproval = deps.requireApproval ?? REQUIRE_ISSUER_APPROVAL;
  const docHashHex = toHex(docHash);
  const record = await deps.repo.getCredential(docHash);
  if (!record) return { status: "TAMPERED", docHashHex };

  const { account } = record;
  // El estado on-chain del emisor se consulta sin capturar errores: si la RPC falla, la verificación lanza.
  const [trust, issuerAccount, approval] = await Promise.all([
    resolveIssuerTrust(deps.api, account.issuer),
    deps.repo.getIssuer(account.issuer),
    requireApproval ? deps.repo.getApproval(account.issuer) : null,
  ]);
  const details: CredentialDetails = {
    pda: record.address,
    credentialTypeLabel: typeLabel(record),
    issuerAddress: account.issuer,
    issuerName: trust.name,
    issuedAt: fromUnixSeconds(account.issuedAt),
  };

  if (!trust.verified) return { ...details, docHashHex, status: "UNVERIFIED_ISSUER", reason: "not-in-directory" };
  if (!issuerAccount?.isActive) return { ...details, docHashHex, status: "UNVERIFIED_ISSUER", reason: "suspended" };
  if (!isApprovalInForce(approval, requireApproval)) {
    return { ...details, docHashHex, status: "UNVERIFIED_ISSUER", reason: "not-approved" };
  }
  if (account.status === CredentialStatus.Revoked) {
    return { ...details, docHashHex, status: "REVOKED", revokedAt: fromUnixSeconds(account.revokedAt) };
  }
  return { ...details, docHashHex, status: "VALID" };
}

/**
 * Resultado para `verification_logs`. `UNVERIFIED_ISSUER` no se registra: el esquema SQL vigente
 * (001_initial_schema.sql) sólo admite VALID/TAMPERED/REVOKED y registrarlo como otro valor falsearía la auditoría.
 */
export function toVerificationResult(outcome: VerificationOutcome): VerificationResult | null {
  return outcome.status === "UNVERIFIED_ISSUER" ? null : outcome.status;
}

/** Registra el resultado sin bloquear la UI (fire-and-forget); un fallo de auditoría se reporta en consola. */
export function logOutcome(outcome: VerificationOutcome, api: VaultApi): void {
  const verificationResult = toVerificationResult(outcome);
  if (!verificationResult) return;
  const input = {
    doc_hash_hex: outcome.docHashHex,
    credential_type: outcome.status === "TAMPERED" ? null : outcome.credentialTypeLabel,
    verification_result: verificationResult,
  };
  void startLog(api, input).catch((err: unknown) =>
    console.warn("No se pudo registrar la verificación en la auditoría:", err instanceof Error ? err.message : err),
  );
}

/** Invoca la API de forma síncrona y convierte un fallo síncrono en rechazo de la misma promesa. */
function startLog(api: VaultApi, input: Parameters<VaultApi["logVerification"]>[0]): Promise<void> {
  try {
    return api.logVerification(input);
  } catch (err) {
    return Promise.reject(err instanceof Error ? err : new Error(String(err)));
  }
}

export function isPdf(file: File): boolean {
  return file.type === "application/pdf" || /\.pdf$/i.test(file.name);
}
