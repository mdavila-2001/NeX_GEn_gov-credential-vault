/**
 * Codecs Borsh escritos a mano según docs/contrato-onchain.md.
 * Se reemplazan por el cliente generado con Codama cuando exista el IDL.
 */
import {
  addCodecSizePrefix,
  fixCodecSize,
  getAddressCodec,
  getBooleanCodec,
  getBytesCodec,
  getEnumCodec,
  getI64Codec,
  getStructCodec,
  getU32Codec,
  getU8Codec,
  getUtf8Codec,
  type Codec,
} from "@solana/kit";
import {
  CredentialStatus,
  CredentialType,
  InstitutionCategory,
  type CredentialAccount,
  type IssuerAccount,
  type IssuerApprovalAccount,
} from "@/types/credential";

export const ISSUER_ACCOUNT_DISCRIMINATOR = new Uint8Array([126, 234, 14, 239, 71, 204, 88, 61]);
export const CREDENTIAL_ACCOUNT_DISCRIMINATOR = new Uint8Array([163, 33, 82, 244, 191, 35, 220, 78]);
export const ISSUER_APPROVAL_DISCRIMINATOR = new Uint8Array([213, 122, 197, 171, 200, 192, 85, 127]);
export const ISSUE_CREDENTIAL_DISCRIMINATOR = new Uint8Array([255, 193, 171, 224, 68, 171, 194, 87]);
export const REVOKE_CREDENTIAL_DISCRIMINATOR = new Uint8Array([38, 123, 95, 95, 223, 158, 169, 87]);

/** Offset del campo `issuer` en CredentialAccount (para filtros memcmp). */
export const CREDENTIAL_ISSUER_OFFSET = 40;

const borshString = () => addCodecSizePrefix(getUtf8Codec(), getU32Codec());
const docHashCodec = () => fixCodecSize(getBytesCodec(), 32);

const issuerBodyCodec = getStructCodec([
  ["authority", getAddressCodec()],
  ["category", getEnumCodec(InstitutionCategory)],
  ["name", borshString()],
  ["isActive", getBooleanCodec()],
  ["bump", getU8Codec()],
]) as unknown as Codec<IssuerAccount>;

const credentialBodyCodec = getStructCodec([
  ["docHash", docHashCodec()],
  ["issuer", getAddressCodec()],
  ["credentialType", getEnumCodec(CredentialType)],
  ["encryptedUri", borshString()],
  ["status", getEnumCodec(CredentialStatus)],
  ["issuedAt", getI64Codec()],
  ["revokedAt", getI64Codec()],
  ["bump", getU8Codec()],
]) as unknown as Codec<CredentialAccount>;

const approvalBodyCodec = getStructCodec([
  ["authority", getAddressCodec()],
  ["approvedAt", getI64Codec()],
  ["revokedAt", getI64Codec()],
  ["bump", getU8Codec()],
]) as unknown as Codec<IssuerApprovalAccount>;

function hasDiscriminator(data: Uint8Array, disc: Uint8Array): boolean {
  if (data.length < 8) return false;
  for (let i = 0; i < 8; i++) if (data[i] !== disc[i]) return false;
  return true;
}

function withDiscriminator(disc: Uint8Array, body: Uint8Array): Uint8Array {
  const out = new Uint8Array(8 + body.length);
  out.set(disc, 0);
  out.set(body, 8);
  return out;
}

export function decodeIssuerAccount(data: Uint8Array): IssuerAccount {
  if (!hasDiscriminator(data, ISSUER_ACCOUNT_DISCRIMINATOR)) throw new Error("No es una IssuerAccount");
  return issuerBodyCodec.decode(data.subarray(8));
}

export function encodeIssuerAccount(account: IssuerAccount): Uint8Array {
  return withDiscriminator(ISSUER_ACCOUNT_DISCRIMINATOR, new Uint8Array(issuerBodyCodec.encode(account)));
}

export function decodeCredentialAccount(data: Uint8Array): CredentialAccount {
  if (!hasDiscriminator(data, CREDENTIAL_ACCOUNT_DISCRIMINATOR)) throw new Error("No es una CredentialAccount");
  const decoded = credentialBodyCodec.decode(data.subarray(8));
  return { ...decoded, docHash: new Uint8Array(decoded.docHash) };
}

export function encodeCredentialAccount(account: CredentialAccount): Uint8Array {
  return withDiscriminator(CREDENTIAL_ACCOUNT_DISCRIMINATOR, new Uint8Array(credentialBodyCodec.encode(account)));
}

export function decodeIssuerApprovalAccount(data: Uint8Array): IssuerApprovalAccount {
  if (!hasDiscriminator(data, ISSUER_APPROVAL_DISCRIMINATOR)) throw new Error("No es una IssuerApproval");
  return approvalBodyCodec.decode(data.subarray(8));
}

export function encodeIssuerApprovalAccount(account: IssuerApprovalAccount): Uint8Array {
  return withDiscriminator(ISSUER_APPROVAL_DISCRIMINATOR, new Uint8Array(approvalBodyCodec.encode(account)));
}
