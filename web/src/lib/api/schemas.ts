import { z } from "zod";

export const MAX_ENCRYPTED_BLOB_BYTES = 10 * 1024 * 1024; // 10 MiB
export const MIN_ENCRYPTED_BLOB_BYTES = 1 + 12 + 16; // version(1) + IV(12) + GCM tag(16)
export const ENCRYPTED_FORMAT_VERSION = 0x01;

export const docHashHexSchema = z
  .string()
  .regex(/^[0-9a-f]{64}$/, "doc_hash_hex debe tener 64 caracteres hexadecimales en minúscula");

export const walletAddressSchema = z
  .string()
  .regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/, "wallet_address Solana inválida");

export const credentialTypeSchema = z.enum([
  "AcademicDegree",
  "BaccalaureateDiploma",
  "SegipCertificate",
  "PropertyTitle",
]);

const CREDENTIAL_TYPE_LABEL_MAP: Record<string, z.infer<typeof credentialTypeSchema> | null> = {
  "Título académico": "AcademicDegree",
  "Diploma de bachiller": "BaccalaureateDiploma",
  "Certificado SEGIP": "SegipCertificate",
  "Título de propiedad": "PropertyTitle",
  Credencial: null,
};

export const normalizedCredentialTypeSchema = z.preprocess((value) => {
  if (typeof value === "string" && value in CREDENTIAL_TYPE_LABEL_MAP) {
    return CREDENTIAL_TYPE_LABEL_MAP[value];
  }
  return value;
}, credentialTypeSchema.nullable());

export const verificationResultSchema = z.enum(["VALID", "TAMPERED", "REVOKED"]);

export const verificationLogSchema = z.object({
  doc_hash_hex: docHashHexSchema,
  credential_type: normalizedCredentialTypeSchema,
  verification_result: verificationResultSchema,
});

export const MAX_VOICE_TEXT_CHARS = 600;

export const voiceReadSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "text requerido")
    .max(MAX_VOICE_TEXT_CHARS, `text supera los ${MAX_VOICE_TEXT_CHARS} caracteres`),
  voice_id: z
    .string()
    .regex(/^[A-Za-z0-9]{10,40}$/, "voice_id inválido")
    .optional(),
});

export function validateEncryptedBlob(bytes: Uint8Array): { ok: true } | { ok: false; error: string } {
  if (bytes.byteLength < MIN_ENCRYPTED_BLOB_BYTES) {
    return { ok: false, error: "Archivo .enc truncado o demasiado corto" };
  }
  if (bytes.byteLength > MAX_ENCRYPTED_BLOB_BYTES) {
    return { ok: false, error: "Archivo .enc supera el límite de 10 MiB" };
  }
  if (bytes[0] !== ENCRYPTED_FORMAT_VERSION) {
    return { ok: false, error: "Versión de formato .enc no soportada (se espera 0x01)" };
  }
  return { ok: true };
}
