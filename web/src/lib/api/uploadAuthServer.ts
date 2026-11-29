/** Sólo servidor (route handlers). Nunca importar desde Client Components. */
import {
  address,
  getBase58Encoder,
  getPublicKeyFromAddress,
  isSignatureBytes,
  verifySignature,
  type Address,
} from "@solana/kit";
import type { SupabaseClient } from "@supabase/supabase-js";
import { uploadAuthSchema } from "./schemas";
import { UPLOAD_AUTH_MAX_SKEW_SECS, buildUploadAuthMessage } from "./uploadAuth";

export type UploadAuthResult = { ok: true; wallet: Address } | { ok: false; status: 401; error: string };

const unauthorized = (error: string): UploadAuthResult => ({ ok: false, status: 401, error });

async function hasValidSignature(wallet: Address, signatureB58: string, message: Uint8Array): Promise<boolean> {
  const signature = new Uint8Array(getBase58Encoder().encode(signatureB58));
  if (!isSignatureBytes(signature)) return false;
  try {
    return await verifySignature(await getPublicKeyFromAddress(wallet), signature, message);
  } catch (err) {
    console.error("[api:upload-auth] verificación Ed25519 falló:", err instanceof Error ? err.message : "desconocido");
    return false;
  }
}

/** Verifica la firma de la wallet emisora sobre `doc_hash_hex` dentro de la ventana anti-replay. */
export async function verifyUploadAuth(
  docHashHex: string,
  fields: Record<string, FormDataEntryValue | null>,
  nowSecs: number = Math.floor(Date.now() / 1000),
): Promise<UploadAuthResult> {
  const parsed = uploadAuthSchema.safeParse(fields);
  if (!parsed.success) return unauthorized("Falta la firma de la wallet emisora");

  const { wallet: rawWallet, issued_at: issuedAt, signature } = parsed.data;
  if (Math.abs(nowSecs - issuedAt) > UPLOAD_AUTH_MAX_SKEW_SECS) return unauthorized("Firma expirada");

  let wallet: Address;
  try {
    wallet = address(rawWallet);
  } catch {
    return unauthorized("wallet inválida");
  }

  const message = buildUploadAuthMessage(docHashHex, wallet, issuedAt);
  if (!(await hasValidSignature(wallet, signature, message))) return unauthorized("Firma inválida");
  return { ok: true, wallet };
}

/** Sólo instituciones del directorio oficial (`issuers.is_verified = true`) pueden subir archivos. */
export async function isVerifiedIssuer(supabase: SupabaseClient, wallet: Address): Promise<boolean> {
  const { data, error } = await supabase
    .from("issuers")
    .select("wallet_address, is_verified")
    .eq("wallet_address", wallet)
    .maybeSingle<{ wallet_address: string; is_verified: boolean }>();
  if (error) throw new Error(`Consulta de emisor falló: ${error.message}`);
  return data?.is_verified === true;
}
