/**
 * Veredicto de verificación calculado en el servidor (M-03). La auditoría no confía en lo que
 * declara el navegador: recalcula el resultado contra Solana y el directorio de emisores con las
 * mismas reglas del verificador público (components/verifier/verify.ts, incluido C-01).
 */
import type { Address } from "@solana/kit";
import { CredentialStatus, CredentialType, type CredentialRecord } from "@/types/credential";
import type { z } from "zod";
import type { credentialTypeSchema } from "./schemas";

type CredentialTypeName = z.infer<typeof credentialTypeSchema>;

const CREDENTIAL_TYPE_NAMES: Record<CredentialType, CredentialTypeName> = {
  [CredentialType.AcademicDegree]: "AcademicDegree",
  [CredentialType.BaccalaureateDiploma]: "BaccalaureateDiploma",
  [CredentialType.SegipCertificate]: "SegipCertificate",
  [CredentialType.PropertyTitle]: "PropertyTitle",
};

export type ServerVerdict =
  | { result: "TAMPERED"; credentialType: null }
  | { result: "VALID" | "REVOKED"; credentialType: CredentialTypeName }
  /** Huella anclada por un emisor fuera del directorio oficial: no es un resultado auditable. */
  | { result: "UNVERIFIED_ISSUER" };

export interface VerdictDeps {
  getCredential(docHash: Uint8Array): Promise<CredentialRecord | null>;
  isVerifiedIssuer(wallet: Address): Promise<boolean>;
}

export async function resolveVerificationVerdict(docHash: Uint8Array, deps: VerdictDeps): Promise<ServerVerdict> {
  const record = await deps.getCredential(docHash);
  if (!record) return { result: "TAMPERED", credentialType: null };
  if (!(await deps.isVerifiedIssuer(record.account.issuer))) return { result: "UNVERIFIED_ISSUER" };

  const credentialType = CREDENTIAL_TYPE_NAMES[record.account.credentialType];
  const result = record.account.status === CredentialStatus.Revoked ? "REVOKED" : "VALID";
  return { result, credentialType };
}
