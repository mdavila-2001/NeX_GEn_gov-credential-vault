import { describe, expect, it } from "vitest";
import {
  buildVaultFragment,
  decryptFile,
  ENC_FORMAT_VERSION,
  ENC_MIN_LENGTH,
  encryptFile,
  exportKeyB64u,
  generateKey,
  hashFile,
  importKeyB64u,
  IV_LENGTH,
  parseVaultFragment,
  TAG_LENGTH,
  toHex,
  VaultCryptoError,
} from "./index";

function randomBytes(n: number): Uint8Array {
  const out = new Uint8Array(n);
  // getRandomValues admite como máximo 65536 bytes por llamada.
  for (let i = 0; i < n; i += 65536) crypto.getRandomValues(out.subarray(i, Math.min(n, i + 65536)));
  return out;
}

async function expectCode(p: Promise<unknown>, code: string) {
  await expect(p).rejects.toBeInstanceOf(VaultCryptoError);
  await expect(p).rejects.toMatchObject({ code });
}

describe("generateKey", () => {
  it("genera AES-GCM 256 extraíble con usos encrypt/decrypt", async () => {
    const key = await generateKey();
    expect(key.algorithm).toMatchObject({ name: "AES-GCM", length: 256 });
    expect(key.extractable).toBe(true);
    expect([...key.usages].sort()).toEqual(["decrypt", "encrypt"]);
  });
});

describe("encryptFile / decryptFile", () => {
  it("roundtrip de un texto con el formato [versión][IV][ct+tag]", async () => {
    const key = await generateKey();
    const plain = new TextEncoder().encode("documento oficial");
    const enc = await encryptFile(key, plain);
    expect(enc[0]).toBe(ENC_FORMAT_VERSION);
    expect(enc.length).toBe(1 + IV_LENGTH + plain.length + TAG_LENGTH);
    expect(await decryptFile(key, enc)).toEqual(plain);
  });

  it("roundtrip de archivo vacío", async () => {
    const key = await generateKey();
    const enc = await encryptFile(key, new Uint8Array(0));
    expect(enc.length).toBe(ENC_MIN_LENGTH);
    expect(await decryptFile(key, enc)).toEqual(new Uint8Array(0));
  });

  it("roundtrip de ~1 MB y conserva el doc_hash", async () => {
    const key = await generateKey();
    const plain = randomBytes(1024 * 1024 + 7);
    const enc = await encryptFile(key, plain);
    const dec = await decryptFile(key, enc);
    expect(toHex(await hashFile(dec))).toBe(toHex(await hashFile(plain)));
  });

  it("acepta Blob, ArrayBuffer y subarrays de Uint8Array", async () => {
    const key = await generateKey();
    const backing = new TextEncoder().encode("xxABCxx");
    const view = backing.subarray(2, 5);
    const fromView = await encryptFile(key, view);
    const fromBlob = await encryptFile(key, new Blob([view]));
    const fromBuf = await encryptFile(key, new TextEncoder().encode("ABC").buffer);
    for (const enc of [fromView, fromBlob, fromBuf]) {
      expect(new TextDecoder().decode(await decryptFile(key, new Blob([enc as BlobPart])))).toBe(
        "ABC",
      );
    }
  });

  it("usa un IV distinto en cada cifrado", async () => {
    const key = await generateKey();
    const plain = new TextEncoder().encode("mismo contenido");
    const ivs = new Set<string>();
    const cts = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const enc = await encryptFile(key, plain);
      ivs.add(toHex(enc.slice(1, 1 + IV_LENGTH)));
      cts.add(toHex(enc.slice(1 + IV_LENGTH)));
    }
    expect(ivs.size).toBe(20);
    expect(cts.size).toBe(20);
  });

  it("falla con una llave errónea", async () => {
    const enc = await encryptFile(await generateKey(), new TextEncoder().encode("secreto"));
    await expectCode(decryptFile(await generateKey(), enc), "DECRYPT_FAILED");
  });

  it.each([
    ["IV", 1],
    ["ciphertext", 1 + IV_LENGTH],
    ["tag", -1],
  ])("falla si se altera 1 byte del %s", async (_name, pos) => {
    const key = await generateKey();
    const enc = await encryptFile(key, new TextEncoder().encode("contenido a proteger"));
    const tampered = enc.slice();
    const i = pos < 0 ? tampered.length + pos : pos;
    tampered[i] ^= 0x01;
    await expectCode(decryptFile(key, tampered), "DECRYPT_FAILED");
  });

  it("rechaza versión desconocida", async () => {
    const key = await generateKey();
    const enc = await encryptFile(key, new TextEncoder().encode("x"));
    enc[0] = 0x02;
    await expectCode(decryptFile(key, enc), "UNSUPPORTED_VERSION");
  });

  it("rechaza archivos vacíos o más cortos que el mínimo", async () => {
    const key = await generateKey();
    await expectCode(decryptFile(key, new Uint8Array(0)), "TRUNCATED");
    const short = new Uint8Array(ENC_MIN_LENGTH - 1);
    short[0] = ENC_FORMAT_VERSION;
    await expectCode(decryptFile(key, short), "TRUNCATED");
  });
});

describe("exportKeyB64u / importKeyB64u", () => {
  it("roundtrip: 43 chars base64url y descifra lo cifrado con la original", async () => {
    const key = await generateKey();
    const b64u = await exportKeyB64u(key);
    expect(b64u).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const imported = await importKeyB64u(b64u);
    expect(await exportKeyB64u(imported)).toBe(b64u);
    const plain = new TextEncoder().encode("hola");
    expect(await decryptFile(imported, await encryptFile(key, plain))).toEqual(plain);
  });

  it("codifica vectores conocidos (sin padding, alfabeto url)", async () => {
    const ff = "_".repeat(42) + "w";
    expect(await exportKeyB64u(await importKeyB64u(ff))).toBe(ff);
    const zero = "A".repeat(43);
    expect(await exportKeyB64u(await importKeyB64u(zero))).toBe(zero);
  });

  it.each([
    ["vacía", ""],
    ["corta", "A".repeat(42)],
    ["larga", "A".repeat(44)],
    ["con padding", "A".repeat(43) + "="],
    ["con caracteres no url", "+".repeat(43)],
    ["no canónica", "A".repeat(42) + "B"],
  ])("rechaza llave %s", async (_name, value) => {
    await expectCode(importKeyB64u(value), "INVALID_KEY");
  });
});

describe("buildVaultFragment / parseVaultFragment", () => {
  const docHashHex = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
  const keyB64u = "abcdefghijklmnopqrstuvwxyz-_ABCDEFGHIJKLMNO";

  it("construye c=<hex>&k=<b64u> y lo parsea con o sin #", () => {
    const frag = buildVaultFragment({ docHashHex, keyB64u });
    expect(frag).toBe(`c=${docHashHex}&k=${keyB64u}`);
    expect(parseVaultFragment(frag)).toEqual({ docHashHex, keyB64u });
    expect(parseVaultFragment(`#${frag}`)).toEqual({ docHashHex, keyB64u });
    expect(parseVaultFragment(`#k=${keyB64u}&c=${docHashHex}`)).toEqual({ docHashHex, keyB64u });
  });

  it("roundtrip con una llave y hash reales", async () => {
    const link = {
      docHashHex: toHex(await hashFile(new TextEncoder().encode("pdf"))),
      keyB64u: await exportKeyB64u(await generateKey()),
    };
    expect(parseVaultFragment(`#${buildVaultFragment(link)}`)).toEqual(link);
  });

  it.each([
    ["vacío", ""],
    ["sólo #", "#"],
    ["sin k", `#c=${docHashHex}`],
    ["sin c", `#k=${keyB64u}`],
    ["hex en mayúsculas", `#c=${docHashHex.toUpperCase()}&k=${keyB64u}`],
    ["hex corto", `#c=${docHashHex.slice(2)}&k=${keyB64u}`],
    ["hex no hex", `#c=${"z".repeat(64)}&k=${keyB64u}`],
    ["llave corta", `#c=${docHashHex}&k=${keyB64u.slice(1)}`],
    ["llave con padding", `#c=${docHashHex}&k=${keyB64u}=`],
    ["basura", "#hola mundo"],
  ])("parse devuelve null para fragmento %s", (_name, value) => {
    expect(parseVaultFragment(value)).toBeNull();
  });

  it("build rechaza entradas inválidas", () => {
    expect(() => buildVaultFragment({ docHashHex: "AB", keyB64u })).toThrow();
    expect(() => buildVaultFragment({ docHashHex: docHashHex.toUpperCase(), keyB64u })).toThrow();
    expect(() => buildVaultFragment({ docHashHex, keyB64u: "x" })).toThrow();
  });
});
