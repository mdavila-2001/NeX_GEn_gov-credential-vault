import { address } from "@solana/kit";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { hashFile, toHex } from "@/lib/crypto";
import { createMockApi, type VaultApi } from "@/lib/api/client";
import { __resetMockStore } from "@/lib/mock-store";
import { MOCK_AUTHORITY, createMockRepository } from "@/lib/solana/mock";
import { CredentialType } from "@/types/credential";
import { isPdf, logOutcome, shortAddress, verifyDocHash } from "./verify";

const signer = { address: MOCK_AUTHORITY } as never;
const pdfBytes = new TextEncoder().encode("%PDF-1.4 contenido de prueba");

beforeEach(() => __resetMockStore());

async function seed(type = CredentialType.AcademicDegree) {
  const repo = createMockRepository();
  const docHash = await hashFile(pdfBytes);
  await repo.issueCredential({ signer, docHash, credentialType: type, encryptedUri: "credentials/x.enc" });
  return { repo, docHash };
}

describe("verifyDocHash", () => {
  it("documento no registrado → TAMPERED", async () => {
    const out = await verifyDocHash(await hashFile(pdfBytes), { repo: createMockRepository(), api: createMockApi() });
    expect(out.status).toBe("TAMPERED");
    expect(out.docHashHex).toHaveLength(64);
  });

  it("credencial activa → VALID con tipo, institución y PDA", async () => {
    const { repo, docHash } = await seed();
    const out = await verifyDocHash(docHash, { repo, api: createMockApi() });
    expect(out.status).toBe("VALID");
    if (out.status !== "VALID") return;
    expect(out.credentialTypeLabel).toBe("Título académico");
    expect(out.issuerName).toBe("Institución Demo (mock)");
    expect(out.pda).toBeTruthy();
    expect(out.docHashHex).toBe(toHex(docHash));
    expect(out.issuedAt.getTime()).toBeGreaterThan(0);
  });

  it("un byte distinto → TAMPERED", async () => {
    const { repo } = await seed();
    const altered = new Uint8Array(pdfBytes);
    altered[0] ^= 1;
    const out = await verifyDocHash(await hashFile(altered), { repo, api: createMockApi() });
    expect(out.status).toBe("TAMPERED");
  });

  it("credencial revocada → REVOKED con fecha", async () => {
    const { repo, docHash } = await seed();
    await repo.revokeCredential({ signer, docHash });
    const out = await verifyDocHash(docHash, { repo, api: createMockApi() });
    expect(out.status).toBe("REVOKED");
    if (out.status === "REVOKED") expect(out.revokedAt.getTime()).toBeGreaterThan(0);
  });

  it("sin perfil o con la API caída usa la dirección abreviada", async () => {
    const { repo, docHash } = await seed();
    const expected = shortAddress(MOCK_AUTHORITY);
    const noProfile: VaultApi = { ...createMockApi(), getIssuerProfile: async () => null };
    const failing: VaultApi = {
      ...createMockApi(),
      getIssuerProfile: async () => {
        throw new Error("red");
      },
    };
    for (const api of [noProfile, failing]) {
      const out = await verifyDocHash(docHash, { repo, api });
      expect(out.status === "VALID" && out.issuerName).toBe(expected);
    }
  });

  it("propaga el error si falla la consulta a Solana", async () => {
    const repo = { ...createMockRepository(), getCredential: async () => Promise.reject(new Error("RPC caído")) };
    await expect(verifyDocHash(new Uint8Array(32), { repo, api: createMockApi() })).rejects.toThrow("RPC caído");
  });
});

describe("logOutcome", () => {
  it("envía el resultado y no rompe si la API falla", async () => {
    const calls: unknown[] = [];
    const api: VaultApi = { ...createMockApi(), logVerification: async (i) => void calls.push(i) };
    logOutcome({ status: "TAMPERED", docHashHex: "ab" }, api);
    expect(calls).toEqual([{ doc_hash_hex: "ab", credential_type: null, verification_result: "TAMPERED" }]);

    const asyncFail: VaultApi = { ...api, logVerification: vi.fn().mockRejectedValue(new Error("x")) };
    const syncFail: VaultApi = {
      ...api,
      logVerification: () => {
        throw new Error("x");
      },
    };
    expect(() => logOutcome({ status: "TAMPERED", docHashHex: "ab" }, asyncFail)).not.toThrow();
    expect(() => logOutcome({ status: "TAMPERED", docHashHex: "ab" }, syncFail)).not.toThrow();
  });
});

describe("helpers", () => {
  it("isPdf", () => {
    expect(isPdf(new File([""], "a.pdf", { type: "application/pdf" }))).toBe(true);
    expect(isPdf(new File([""], "A.PDF"))).toBe(true);
    expect(isPdf(new File([""], "a.png", { type: "image/png" }))).toBe(false);
  });
  it("shortAddress", () => {
    expect(shortAddress(address("4Nd1mBQtrMJVYVfKf2PJy9NZUZdTAsp7D4xWLs4gDB4T"))).toBe("4Nd1…DB4T");
  });
});
