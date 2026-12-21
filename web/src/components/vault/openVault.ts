/**
 * Orquestación pura de la bóveda ciudadana. Sin React ni acceso global: todas las
 * dependencias se inyectan para poder probarla con implementaciones falsas.
 * La llave `k` sólo se usa en memoria para descifrar; nunca se registra ni se envía.
 */
import {
  CredentialStatus,
  type CredentialRecord,
  type IssuerAccount,
  type IssuerApprovalAccount,
  type IssuerProfile,
} from "@/types/credential";
import { isApprovalInForce } from "@/lib/solana/approval";

export interface VaultLink {
  docHashHex: string;
  keyB64u: string;
}

export interface OpenVaultDeps {
  getCredential(docHash: Uint8Array): Promise<CredentialRecord | null>;
  getIssuerProfile(walletAddress: string): Promise<IssuerProfile | null>;
  /** Aprobación del admin (programa v2); null si no existe. */
  getApproval(authority: CredentialRecord["account"]["issuer"]): Promise<IssuerApprovalAccount | null>;
  /** true cuando el programa es v2 y la aprobación es obligatoria. */
  requireApproval: boolean;
  /** Cuenta del emisor on-chain (`is_active`); null si no está registrado. */
  getIssuer(authority: CredentialRecord["account"]["issuer"]): Promise<IssuerAccount | null>;
  downloadEncrypted(docHashHex: string): Promise<Uint8Array>;
  importKey(keyB64u: string): Promise<CryptoKey>;
  decrypt(key: CryptoKey, enc: Uint8Array): Promise<Uint8Array>;
  hash(bytes: Uint8Array): Promise<Uint8Array>;
  toHex(bytes: Uint8Array): string;
  fromHex(hex: string): Uint8Array;
}

export type VaultErrorKind =
  | "not-registered" // la credencial no existe on-chain
  | "file-not-found" // el .enc no está en el almacenamiento
  | "invalid-key" // la llave del enlace no tiene formato válido
  | "wrong-key" // el descifrado falló (llave incorrecta o archivo alterado)
  | "hash-mismatch" // el PDF descifrado no coincide con la huella on-chain
  | "network"; // fallo al consultar la red o el servidor

export interface VaultSuccess {
  ok: true;
  pdf: Uint8Array;
  record: CredentialRecord;
  issuerName: string | null;
  /** true sólo si el emisor figura en el directorio oficial con `is_verified` Y está activo on-chain (falla cerrado). */
  issuerVerified: boolean;
  /** Estado `is_active` on-chain del emisor; null si no se pudo consultar o no tiene cuenta. */
  issuerActive: boolean | null;
  /** Aprobación del admin vigente (programa v2); true también cuando la regla no es obligatoria. */
  issuerApproved: boolean;
  revoked: boolean;
}

export interface VaultFailure {
  ok: false;
  kind: VaultErrorKind;
}

export type VaultResult = VaultSuccess | VaultFailure;

const fail = (kind: VaultErrorKind): VaultFailure => ({ ok: false, kind });

function isNotFound(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { status?: unknown }).status === 404;
}

export async function openVault(link: VaultLink, deps: OpenVaultDeps): Promise<VaultResult> {
  let record: CredentialRecord | null;
  try {
    record = await deps.getCredential(deps.fromHex(link.docHashHex));
  } catch {
    return fail("network");
  }
  if (!record) return fail("not-registered");

  let enc: Uint8Array;
  try {
    enc = await deps.downloadEncrypted(link.docHashHex);
  } catch (error) {
    return fail(isNotFound(error) ? "file-not-found" : "network");
  }

  let key: CryptoKey;
  try {
    key = await deps.importKey(link.keyB64u);
  } catch {
    return fail("invalid-key");
  }

  let pdf: Uint8Array;
  try {
    pdf = await deps.decrypt(key, enc);
  } catch {
    return fail("wrong-key");
  }

  let matchesHash = false;
  try {
    matchesHash = deps.toHex(await deps.hash(pdf)) === link.docHashHex;
  } catch {
    return fail("hash-mismatch");
  }
  if (!matchesHash) return fail("hash-mismatch");

  // Si el directorio no responde se muestra la dirección y el emisor queda como NO verificado.
  const [profile, issuerAccount, approval] = await Promise.all([
    deps.getIssuerProfile(record.account.issuer).catch(() => null),
    deps.getIssuer(record.account.issuer).catch(() => null),
    deps.requireApproval ? deps.getApproval(record.account.issuer).catch(() => null) : null,
  ]);
  const issuerActive = issuerAccount ? issuerAccount.isActive : null;
  const issuerApproved = isApprovalInForce(approval, deps.requireApproval);

  return {
    ok: true,
    pdf,
    record,
    issuerName: profile?.legal_name ?? null,
    issuerVerified: profile?.is_verified === true && issuerActive === true && issuerApproved,
    issuerActive,
    issuerApproved,
    revoked: record.account.status === CredentialStatus.Revoked,
  };
}

/**
 * Extrae el fragmento de un enlace pegado (URL completa, `#c=…&k=…` o `c=…&k=…`).
 * Se procesa sólo en el navegador.
 */
export function extractFragment(pasted: string): string {
  const text = pasted.trim();
  const i = text.indexOf("#");
  return i >= 0 ? text.slice(i + 1) : text;
}

export function credentialFileName(docHashHex: string): string {
  return `credencial-${docHashHex.slice(0, 8)}.pdf`;
}
