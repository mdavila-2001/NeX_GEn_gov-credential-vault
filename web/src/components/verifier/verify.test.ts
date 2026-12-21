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

  it("C-01: Given un emisor fuera del directorio o con la API caída, Then falla cerrado como UNVERIFIED_ISSUER", async () => {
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
      expect(out.status).toBe("UNVERIFIED_ISSUER");
      expect(out.status !== "TAMPERED" && out.issuerName).toBe(expected);
    }
  });

  it("C-01: Given un impostor auto-registrado con nombre oficial pero is_verified=false, Then NO es VALID", async () => {
    const { repo, docHash } = await seed();
    const impostor: VaultApi = {
      ...createMockApi(),
      getIssuerProfile: async (wallet) => ({
        wallet_address: wallet,
        legal_name: "Ministerio de Educacion - Bolivia",
        institution_category: "MinEdu",
        is_verified: false,
      }),
    };

    const out = await verifyDocHash(docHash, { repo, api: impostor });

    expect(out.status).toBe("UNVERIFIED_ISSUER");
  });

  it("C-01: Given un emisor no verificado que revocó, Then prevalece UNVERIFIED_ISSUER", async () => {
    const { repo, docHash } = await seed();
    await repo.revokeCredential({ signer, docHash });
    const out = await verifyDocHash(docHash, { repo, api: { ...createMockApi(), getIssuerProfile: async () => null } });
    expect(out.status).toBe("UNVERIFIED_ISSUER");
  });

  it("Given un emisor verificado pero suspendido on-chain, Then UNVERIFIED_ISSUER (reason suspended), aunque esté activa", async () => {
    const { repo, docHash } = await seed();
    const suspended = { ...repo, getIssuer: async () => ({ ...(await repo.getIssuer(MOCK_AUTHORITY))!, isActive: false }) };
    const out = await verifyDocHash(docHash, { repo: suspended, api: createMockApi() });
    expect(out).toMatchObject({ status: "UNVERIFIED_ISSUER", reason: "suspended" });
  });

  it("Given un emisor verificado cuya cuenta on-chain no existe, Then UNVERIFIED_ISSUER (suspended)", async () => {
    const { repo, docHash } = await seed();
    const out = await verifyDocHash(docHash, { repo: { ...repo, getIssuer: async () => null }, api: createMockApi() });
    expect(out).toMatchObject({ status: "UNVERIFIED_ISSUER", reason: "suspended" });
  });

  it("Given emisor suspendido que además revocó, Then prevalece UNVERIFIED_ISSUER", async () => {
    const { repo, docHash } = await seed();
    await repo.revokeCredential({ signer, docHash });
    const suspended = { ...repo, getIssuer: async () => ({ ...(await repo.getIssuer(MOCK_AUTHORITY))!, isActive: false }) };
    expect((await verifyDocHash(docHash, { repo: suspended, api: createMockApi() })).status).toBe("UNVERIFIED_ISSUER");
  });

  it("Given que falla la consulta del emisor on-chain, Then la verificación lanza (no inventa VALID)", async () => {
    const { repo, docHash } = await seed();
    const down = { ...repo, getIssuer: async () => Promise.reject(new Error("RPC caído")) };
    await expect(verifyDocHash(docHash, { repo: down, api: createMockApi() })).rejects.toThrow("RPC caído");
  });

  it("C-01: el no-verificado en directorio conserva reason not-in-directory", async () => {
    const { repo, docHash } = await seed();
    const out = await verifyDocHash(docHash, { repo, api: { ...createMockApi(), getIssuerProfile: async () => null } });
    expect(out).toMatchObject({ status: "UNVERIFIED_ISSUER", reason: "not-in-directory" });
  });

  it("v2: con aprobación obligatoria, un emisor sin aprobación o con aprobación retirada → UNVERIFIED_ISSUER (not-approved)", async () => {
    const { repo, docHash } = await seed();
    const api = createMockApi();
    const noApproval = { ...repo, getApproval: async () => null };
    const revoked = { ...repo, getApproval: async () => ({ authority: MOCK_AUTHORITY, approvedAt: 1n, revokedAt: 9n, bump: 1 }) };
    for (const r of [noApproval, revoked]) {
      const out = await verifyDocHash(docHash, { repo: r, api, requireApproval: true });
      expect(out).toMatchObject({ status: "UNVERIFIED_ISSUER", reason: "not-approved" });
    }
  });

  it("v2: con aprobación vigente → VALID; con la bandera apagada no consulta aprobaciones (compatible con v1)", async () => {
    const { repo, docHash } = await seed();
    const api = createMockApi();
    const approved = { ...repo, getApproval: async () => ({ authority: MOCK_AUTHORITY, approvedAt: 1n, revokedAt: 0n, bump: 1 }) };
    expect((await verifyDocHash(docHash, { repo: approved, api, requireApproval: true })).status).toBe("VALID");

    const getApproval = vi.fn(async () => null);
    const v1 = { ...repo, getApproval };
    expect((await verifyDocHash(docHash, { repo: v1, api, requireApproval: false })).status).toBe("VALID");
    expect(getApproval).not.toHaveBeenCalled();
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
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(() => logOutcome({ status: "TAMPERED", docHashHex: "ab" }, asyncFail)).not.toThrow();
    expect(() => logOutcome({ status: "TAMPERED", docHashHex: "ab" }, syncFail)).not.toThrow();
    await vi.waitFor(() => expect(warn).toHaveBeenCalledTimes(2));
    warn.mockRestore();
  });

  it("no registra UNVERIFIED_ISSUER (el CHECK de verification_logs no lo admite)", () => {
    const logVerification = vi.fn(async () => undefined);
    const outcome = {
      status: "UNVERIFIED_ISSUER" as const,
      reason: "not-in-directory" as const,
      docHashHex: "ab",
      pda: "p",
      credentialTypeLabel: "Título académico",
      issuerAddress: "x",
      issuerName: "x",
      issuedAt: new Date(0),
    };
    logOutcome(outcome, { ...createMockApi(), logVerification });
    expect(logVerification).not.toHaveBeenCalled();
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
