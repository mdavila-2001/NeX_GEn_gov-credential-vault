import "../zodConfig";
import { z } from "zod";

/**
 * 4 MiB: las funciones serverless de Netlify limitan el payload de petición/respuesta (≈6 MB, y menos
 * una vez codificado el cuerpo), así que el `.enc` (que viaja por
 * `/api/credentials/*`) debe caber holgadamente con la cabecera multipart.
 */
export const MAX_ENCRYPTED_BLOB_BYTES = 4 * 1024 * 1024;
/** Margen para los campos y separadores multipart que acompañan al blob. */
export const MAX_UPLOAD_REQUEST_BYTES = MAX_ENCRYPTED_BLOB_BYTES + 64 * 1024;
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

export const voiceIdSchema = z.string().regex(/^[A-Za-z0-9]{10,40}$/, "voice_id inválido");

/** `voice_id` sólo puede ser uno de los configurados en el servidor (allowlist). */
export function createVoiceReadSchema(allowedVoiceIds: readonly string[]) {
  return z.object({
    text: z
      .string()
      .trim()
      .min(1, "text requerido")
      .max(MAX_VOICE_TEXT_CHARS, `text supera los ${MAX_VOICE_TEXT_CHARS} caracteres`),
    voice_id: voiceIdSchema
      .refine((id) => allowedVoiceIds.includes(id), "voice_id no permitido")
      .optional(),
  });
}

/** Firma base58 Ed25519 (64 bytes → 86–88 caracteres). */
const base58SignatureSchema = z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{64,90}$/, "signature inválida");

/** Campos de autorización que acompañan a `POST /api/credentials/upload` (ver lib/api/uploadAuth.ts). */
export const uploadAuthSchema = z.object({
  wallet: walletAddressSchema,
  issued_at: z.coerce.number().int().positive(),
  signature: base58SignatureSchema,
});

export type EncryptedBlobCheck = { ok: true } | { ok: false; status: 400 | 413; error: string };

export function validateEncryptedBlob(bytes: Uint8Array): EncryptedBlobCheck {
  if (bytes.byteLength < MIN_ENCRYPTED_BLOB_BYTES) {
    return { ok: false, status: 400, error: "Archivo .enc truncado o demasiado corto" };
  }
  if (bytes.byteLength > MAX_ENCRYPTED_BLOB_BYTES) {
    return { ok: false, status: 413, error: "Archivo .enc supera el límite de 4 MiB" };
  }
  if (bytes[0] !== ENCRYPTED_FORMAT_VERSION) {
    return { ok: false, status: 400, error: "Versión de formato .enc no soportada (se espera 0x01)" };
  }
  return { ok: true };
}
