/**
 * Autorización de `POST /api/credentials/upload` (A-02): la wallet emisora firma un mensaje
 * canónico ligado al `doc_hash` y a una marca de tiempo. El servidor reconstruye el mismo
 * mensaje, verifica la firma Ed25519 y exige que la wallet figure como emisor verificado.
 * No contiene PII: sólo la huella pública, la dirección de la wallet y la hora.
 */
import { getBase58Decoder, type Address } from "@solana/kit";

/** Ventana de validez de una firma de subida (anti-replay). */
export const UPLOAD_AUTH_MAX_SKEW_SECS = 300;

/** Firma `message` con la wallet y devuelve los 64 bytes de la firma Ed25519. */
export type SignMessageFn = (message: Uint8Array) => Promise<Uint8Array>;

export interface UploadAuth {
  wallet: Address;
  /** Unix segundos. */
  issuedAt: number;
  /** Firma Ed25519 en base58. */
  signature: string;
}

export function buildUploadAuthMessage(docHashHex: string, wallet: string, issuedAt: number): Uint8Array {
  return new TextEncoder().encode(
    `gov-credential-vault:upload\ndoc_hash_hex:${docHashHex}\nwallet:${wallet}\nissued_at:${issuedAt}`,
  );
}

export async function createUploadAuth(
  docHashHex: string,
  wallet: Address,
  signMessage: SignMessageFn,
  nowMs: number = Date.now(),
): Promise<UploadAuth> {
  const issuedAt = Math.floor(nowMs / 1000);
  const signature = await signMessage(buildUploadAuthMessage(docHashHex, wallet, issuedAt));
  return { wallet, issuedAt, signature: getBase58Decoder().decode(signature) };
}
