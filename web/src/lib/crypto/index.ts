/**
 * Criptografía en el navegador (Web Crypto API). Regla de oro: el PDF legible
 * nunca sale del dispositivo; sólo viajan doc_hash (32 B) y el blob cifrado.
 *
 * DUEÑO de las funciones marcadas TODO: sesión A (Cripto). Formatos: docs/contrato-onchain.md §3.
 */

export type BinaryInput = Blob | ArrayBuffer | Uint8Array;

async function toArrayBuffer(input: BinaryInput): Promise<ArrayBuffer> {
  if (input instanceof Uint8Array) {
    return input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength) as ArrayBuffer;
  }
  if (input instanceof ArrayBuffer) return input;
  return input.arrayBuffer();
}

/** SHA-256 del contenido → exactamente 32 bytes (`doc_hash: [u8; 32]`). */
export async function hashFile(input: BinaryInput): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest("SHA-256", await toArrayBuffer(input));
  return new Uint8Array(digest);
}

export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function fromHex(hex: string): Uint8Array {
  if (!/^(?:[0-9a-fA-F]{2})*$/.test(hex)) throw new Error("Hex inválido");
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

// ---------------------------------------------------------------------------
// Cifrado AES-GCM 256, formato `.enc` y enlace de bóveda (docs/contrato-onchain.md §3).
// ---------------------------------------------------------------------------

/** Versión actual del formato `.enc`: [0x01][IV 12B][ciphertext+tag]. */
export const ENC_FORMAT_VERSION = 1;

export const IV_LENGTH = 12;
export const TAG_LENGTH = 16;
export const KEY_LENGTH = 32;
/** Longitud de la llave raw (32 B) en base64url sin padding. */
export const KEY_B64U_LENGTH = 43;
/** Tamaño mínimo de un `.enc` válido (contenido vacío): versión + IV + tag. */
export const ENC_MIN_LENGTH = 1 + IV_LENGTH + TAG_LENGTH;

export type VaultCryptoErrorCode =
  | "UNSUPPORTED_VERSION"
  | "TRUNCATED"
  | "DECRYPT_FAILED"
  | "INVALID_KEY";

/** Error con código estable para que la UI muestre mensajes específicos. */
export class VaultCryptoError extends Error {
  readonly code: VaultCryptoErrorCode;
  constructor(code: VaultCryptoErrorCode, message: string) {
    super(message);
    this.name = "VaultCryptoError";
    this.code = code;
  }
}

const AES = "AES-GCM";

/** Genera una llave AES-GCM 256 extraíble. */
export async function generateKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: AES, length: 256 }, true, ["encrypt", "decrypt"]);
}

/** Cifra y devuelve el contenido del archivo `.enc`. IV aleatorio por llamada. */
export async function encryptFile(key: CryptoKey, input: BinaryInput): Promise<Uint8Array> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const ct = new Uint8Array(
    await crypto.subtle.encrypt({ name: AES, iv }, key, await toArrayBuffer(input)),
  );
  const out = new Uint8Array(1 + IV_LENGTH + ct.length);
  out[0] = ENC_FORMAT_VERSION;
  out.set(iv, 1);
  out.set(ct, 1 + IV_LENGTH);
  return out;
}

/** Descifra un `.enc`. Lanza si la llave es incorrecta o el blob fue alterado. */
export async function decryptFile(key: CryptoKey, enc: BinaryInput): Promise<Uint8Array> {
  const bytes = new Uint8Array(await toArrayBuffer(enc));
  if (bytes.length === 0) {
    throw new VaultCryptoError("TRUNCATED", "Archivo cifrado vacío");
  }
  if (bytes[0] !== ENC_FORMAT_VERSION) {
    throw new VaultCryptoError(
      "UNSUPPORTED_VERSION",
      `Versión de archivo cifrado desconocida (${bytes[0]}); se esperaba ${ENC_FORMAT_VERSION}`,
    );
  }
  if (bytes.length < ENC_MIN_LENGTH) {
    throw new VaultCryptoError(
      "TRUNCATED",
      `Archivo cifrado incompleto: ${bytes.length} bytes (mínimo ${ENC_MIN_LENGTH})`,
    );
  }
  const iv = bytes.slice(1, 1 + IV_LENGTH);
  const ct = bytes.slice(1 + IV_LENGTH);
  try {
    return new Uint8Array(await crypto.subtle.decrypt({ name: AES, iv }, key, ct));
  } catch {
    // AES-GCM no distingue llave errónea de datos alterados: ambos fallan la autenticación.
    throw new VaultCryptoError(
      "DECRYPT_FAILED",
      "No se pudo descifrar: la llave es incorrecta o el archivo fue alterado",
    );
  }
}

function bytesToB64u(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64uToBytes(b64u: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]*$/.test(b64u)) throw new Error("base64url inválido");
  const b64 = b64u.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/** Exporta la llave (raw) a base64url sin padding (43 caracteres). */
export async function exportKeyB64u(key: CryptoKey): Promise<string> {
  return bytesToB64u(new Uint8Array(await crypto.subtle.exportKey("raw", key)));
}

/** Importa una llave desde base64url. */
export async function importKeyB64u(b64u: string): Promise<CryptoKey> {
  if (typeof b64u !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(b64u)) {
    throw new VaultCryptoError(
      "INVALID_KEY",
      `Llave inválida: se esperaban ${KEY_B64U_LENGTH} caracteres base64url`,
    );
  }
  const raw = b64uToBytes(b64u);
  // 43 chars = 258 bits: los 2 bits sobrantes deben ser 0 (forma canónica).
  if (raw.length !== KEY_LENGTH || bytesToB64u(raw) !== b64u) {
    throw new VaultCryptoError("INVALID_KEY", "Llave inválida: codificación no canónica");
  }
  return crypto.subtle.importKey("raw", raw as Uint8Array<ArrayBuffer>, { name: AES }, true, [
    "encrypt",
    "decrypt",
  ]);
}

export interface VaultLink {
  docHashHex: string;
  keyB64u: string;
}

const DOC_HASH_HEX_RE = /^[0-9a-f]{64}$/;
const KEY_B64U_RE = /^[A-Za-z0-9_-]{43}$/;

/** Construye el fragmento `#c=<doc_hash_hex>&k=<llave>` (sin el `#`). */
export function buildVaultFragment(link: VaultLink): string {
  if (!DOC_HASH_HEX_RE.test(link.docHashHex)) {
    throw new Error("docHashHex inválido: se esperaban 64 caracteres hex en minúsculas");
  }
  if (!KEY_B64U_RE.test(link.keyB64u)) {
    throw new Error(`keyB64u inválida: se esperaban ${KEY_B64U_LENGTH} caracteres base64url`);
  }
  return `c=${link.docHashHex}&k=${link.keyB64u}`;
}

/** Parsea `location.hash` (con o sin `#`). null si falta algún campo o es inválido. */
export function parseVaultFragment(hash: string): VaultLink | null {
  if (typeof hash !== "string") return null;
  const params = new URLSearchParams(hash.startsWith("#") ? hash.slice(1) : hash);
  const c = params.get("c");
  const k = params.get("k");
  if (c === null || k === null) return null;
  if (!DOC_HASH_HEX_RE.test(c) || !KEY_B64U_RE.test(k)) return null;
  return { docHashHex: c, keyB64u: k };
}
