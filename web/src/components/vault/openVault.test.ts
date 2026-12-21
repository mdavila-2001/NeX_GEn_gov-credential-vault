import { describe, expect, it, vi } from "vitest";
import { CredentialStatus, CredentialType, InstitutionCategory, type CredentialRecord } from "@/types/credential";
import { credentialFileName, extractFragment, openVault, type OpenVaultDeps } from "./openVault";

const HASH = "ab".repeat(32);
const link = { docHashHex: HASH, keyB64u: "k".repeat(43) };
const pdf = new Uint8Array([1, 2, 3]);

function record(status = CredentialStatus.Active): CredentialRecord {
  return {
    address: "Addr" as never,
    account: {
      docHash: new Uint8Array(32),
      issuer: "Issuer" as never,
      credentialType: CredentialType.AcademicDegree,
      encryptedUri: "x",
      status,
      issuedAt: 1n,
      revokedAt: 0n,
      bump: 1,
    },
  };
}

function deps(over: Partial<OpenVaultDeps> = {}): OpenVaultDeps {
  return {
    getCredential: vi.fn(async () => record()),
    getIssuerProfile: vi.fn(async () => ({
      wallet_address: "Issuer",
      legal_name: "Universidad X",
      institution_category: "University",
      is_verified: true,
    })),
    getIssuer: vi.fn(async () => ({
      authority: "Issuer" as never,
      category: InstitutionCategory.University,
      name: "Universidad X",
      isActive: true,
      bump: 1,
    })),
    getApproval: vi.fn(async () => ({ authority: "Issuer" as never, approvedAt: 1n, revokedAt: 0n, bump: 1 })),
    requireApproval: false,
    downloadEncrypted: vi.fn(async () => new Uint8Array([9])),
    importKey: vi.fn(async () => ({}) as CryptoKey),
    decrypt: vi.fn(async () => pdf),
    hash: vi.fn(async () => new Uint8Array(32)),
    toHex: vi.fn(() => HASH),
    fromHex: vi.fn(() => new Uint8Array(32)),
    ...over,
  };
}

describe("openVault", () => {
  it("abre una credencial activa", async () => {
    const r = await openVault(link, deps());
    expect(r).toMatchObject({ ok: true, issuerName: "Universidad X", revoked: false });
  });

  it("emisor verificado y activo on-chain → issuerVerified true", async () => {
    expect(await openVault(link, deps())).toMatchObject({ ok: true, issuerVerified: true, issuerActive: true });
  });

  it("emisor verificado pero suspendido on-chain → issuerVerified false (issuerActive false)", async () => {
    const suspended = async () => ({
      authority: "Issuer" as never,
      category: InstitutionCategory.University,
      name: "Universidad X",
      isActive: false,
      bump: 1,
    });
    expect(await openVault(link, deps({ getIssuer: suspended }))).toMatchObject({
      ok: true,
      issuerVerified: false,
      issuerActive: false,
    });
  });

  it("si no se puede consultar el emisor on-chain → falla cerrado (issuerVerified false, issuerActive null)", async () => {
    const down = async () => Promise.reject(new Error("rpc"));
    expect(await openVault(link, deps({ getIssuer: down }))).toMatchObject({
      ok: true,
      issuerVerified: false,
      issuerActive: null,
    });
    expect(await openVault(link, deps({ getIssuer: async () => null }))).toMatchObject({
      issuerVerified: false,
      issuerActive: null,
    });
  });

  it("v2: con aprobación obligatoria, sin aprobación o retirada → issuerVerified false; vigente → true", async () => {
    const gone = { authority: "Issuer" as never, approvedAt: 1n, revokedAt: 7n, bump: 1 };
    for (const getApproval of [async () => null, async () => gone]) {
      expect(await openVault(link, deps({ requireApproval: true, getApproval }))).toMatchObject({
        ok: true,
        issuerVerified: false,
        issuerApproved: false,
      });
    }
    expect(await openVault(link, deps({ requireApproval: true }))).toMatchObject({ issuerVerified: true, issuerApproved: true });
  });

  it("v1: con la bandera apagada no consulta aprobaciones", async () => {
    const d = deps({ requireApproval: false });
    expect(await openVault(link, d)).toMatchObject({ issuerVerified: true, issuerApproved: true });
    expect(d.getApproval).not.toHaveBeenCalled();
  });

  it("marca revocada pero entrega el PDF", async () => {
    const r = await openVault(link, deps({ getCredential: async () => record(CredentialStatus.Revoked) }));
    expect(r).toMatchObject({ ok: true, revoked: true });
  });

  it("credencial inexistente", async () => {
    const d = deps({ getCredential: async () => null });
    expect(await openVault(link, d)).toEqual({ ok: false, kind: "not-registered" });
    expect(d.downloadEncrypted).not.toHaveBeenCalled();
  });

  it("archivo no encontrado vs error de red", async () => {
    const nf = deps({ downloadEncrypted: async () => Promise.reject(Object.assign(new Error("x"), { status: 404 })) });
    expect(await openVault(link, nf)).toEqual({ ok: false, kind: "file-not-found" });
    const net = deps({ downloadEncrypted: async () => Promise.reject(new Error("boom")) });
    expect(await openVault(link, net)).toEqual({ ok: false, kind: "network" });
  });

  it("error de RPC", async () => {
    const d = deps({ getCredential: async () => Promise.reject(new Error("rpc")) });
    expect(await openVault(link, d)).toEqual({ ok: false, kind: "network" });
  });

  it("llave inválida y llave incorrecta", async () => {
    const bad = deps({ importKey: async () => Promise.reject(new Error("fmt")) });
    expect(await openVault(link, bad)).toEqual({ ok: false, kind: "invalid-key" });
    const wrong = deps({ decrypt: async () => Promise.reject(new Error("OperationError")) });
    expect(await openVault(link, wrong)).toEqual({ ok: false, kind: "wrong-key" });
  });

  it("hash no coincide", async () => {
    const d = deps({ toHex: () => "00".repeat(32) });
    expect(await openVault(link, d)).toEqual({ ok: false, kind: "hash-mismatch" });
  });

  it("tolera fallo al obtener el perfil del emisor, marcándolo como NO verificado", async () => {
    const d = deps({ getIssuerProfile: async () => Promise.reject(new Error("x")) });
    expect(await openVault(link, d)).toMatchObject({ ok: true, issuerName: null, issuerVerified: false });
  });

  it("C-01: Given un emisor verificado, Then issuerVerified es true", async () => {
    expect(await openVault(link, deps())).toMatchObject({ ok: true, issuerVerified: true });
  });

  it("C-01: Given un emisor con nombre oficial pero is_verified=false, Then issuerVerified es false", async () => {
    const d = deps({
      getIssuerProfile: async () => ({
        wallet_address: "Issuer",
        legal_name: "Ministerio de Educacion - Bolivia",
        institution_category: "MinEdu",
        is_verified: false,
      }),
    });
    expect(await openVault(link, d)).toMatchObject({ ok: true, issuerVerified: false });
  });
});

describe("helpers", () => {
  it("extractFragment", () => {
    expect(extractFragment("https://x.y/boveda#c=1&k=2")).toBe("c=1&k=2");
    expect(extractFragment(" #c=1&k=2 ")).toBe("c=1&k=2");
    expect(extractFragment("c=1&k=2")).toBe("c=1&k=2");
  });
  it("credentialFileName", () => {
    expect(credentialFileName(HASH)).toBe("credencial-abababab.pdf");
  });
});
