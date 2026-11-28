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
// TODO(sesión A): implementar. Firmas estables: C (Emisión) y E (Bóveda) ya las consumen.
// ---------------------------------------------------------------------------

/** Versión actual del formato `.enc`: [0x01][IV 12B][ciphertext+tag]. */
export const ENC_FORMAT_VERSION = 1;

/** Genera una llave AES-GCM 256 extraíble. */
export async function generateKey(): Promise<CryptoKey> {
  throw new Error("TODO(sesión A): generateKey");
}

/** Cifra y devuelve el contenido del archivo `.enc`. IV aleatorio por llamada. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function encryptFile(key: CryptoKey, input: BinaryInput): Promise<Uint8Array> {
  throw new Error("TODO(sesión A): encryptFile");
}

/** Descifra un `.enc`. Lanza si la llave es incorrecta o el blob fue alterado. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function decryptFile(key: CryptoKey, enc: BinaryInput): Promise<Uint8Array> {
  throw new Error("TODO(sesión A): decryptFile");
}

/** Exporta la llave (raw) a base64url sin padding (43 caracteres). */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function exportKeyB64u(key: CryptoKey): Promise<string> {
  throw new Error("TODO(sesión A): exportKeyB64u");
}

/** Importa una llave desde base64url. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function importKeyB64u(b64u: string): Promise<CryptoKey> {
  throw new Error("TODO(sesión A): importKeyB64u");
}

export interface VaultLink {
  docHashHex: string;
  keyB64u: string;
}

/** Construye el fragmento `#c=<doc_hash_hex>&k=<llave>` (sin el `#`). */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function buildVaultFragment(link: VaultLink): string {
  throw new Error("TODO(sesión A): buildVaultFragment");
}

/** Parsea `location.hash` (con o sin `#`). null si falta algún campo o es inválido. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function parseVaultFragment(hash: string): VaultLink | null {
  throw new Error("TODO(sesión A): parseVaultFragment");
}
