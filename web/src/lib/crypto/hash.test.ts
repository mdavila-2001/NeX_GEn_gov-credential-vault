import { describe, expect, it } from "vitest";
import { fromHex, hashFile, toHex } from "./index";

describe("hashFile", () => {
  it("SHA-256 de 'abc' coincide con el vector NIST y tiene 32 bytes", async () => {
    const h = await hashFile(new TextEncoder().encode("abc"));
    expect(h).toHaveLength(32);
    expect(toHex(h)).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });

  it("acepta Blob y ArrayBuffer con el mismo resultado", async () => {
    const bytes = new TextEncoder().encode("documento");
    const a = await hashFile(bytes);
    const b = await hashFile(new Blob([bytes]));
    const c = await hashFile(bytes.buffer);
    expect(toHex(b)).toBe(toHex(a));
    expect(toHex(c)).toBe(toHex(a));
  });

  it("cambiar 1 byte cambia la huella", async () => {
    const bytes = new TextEncoder().encode("documento");
    const tampered = bytes.slice();
    tampered[0] ^= 1;
    expect(toHex(await hashFile(tampered))).not.toBe(toHex(await hashFile(bytes)));
  });

  it("toHex/fromHex son inversos", () => {
    const b = new Uint8Array([0, 1, 254, 255]);
    expect(fromHex(toHex(b))).toEqual(b);
    expect(() => fromHex("zz")).toThrow();
  });
});
