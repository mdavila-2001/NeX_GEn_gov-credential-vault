import { beforeEach, describe, expect, it, vi } from "vitest";
import { CredentialType } from "@/types/credential";

vi.mock("@/lib/crypto", async (orig) => ({
  ...(await orig<typeof import("@/lib/crypto")>()),
  generateKey: vi.fn(async () => ({}) as CryptoKey),
  encryptFile: vi.fn(async () => new Uint8Array([1, 2, 3])),
  exportKeyB64u: vi.fn(async () => "K".repeat(43)),
  buildVaultFragment: vi.fn(({ docHashHex, keyB64u }: { docHashHex: string; keyB64u: string }) => `c=${docHashHex}&k=${keyB64u}`),
}));

import { ApiError, createMockApi, type VaultApi } from "@/lib/api/client";
import { buildUploadAuthMessage, type UploadAuth } from "@/lib/api/uploadAuth";
import { __resetMockStore } from "@/lib/mock-store";
import { MOCK_AUTHORITY, TransactionPendingError, VaultError, type CredentialRepository } from "@/lib/solana";
import { createMockRepository } from "@/lib/solana/mock";
import { describeIssueError, runIssuance, type IssueStep } from "./issueFlow";

const signer = { address: MOCK_AUTHORITY, signAndSendTransactions: async () => [] };
const file = () => new Blob([new Uint8Array([37, 80, 68, 70])], { type: "application/pdf" });
const base = { file: file(), credentialType: CredentialType.AcademicDegree, signer };

describe("runIssuance", () => {
  beforeEach(() => __resetMockStore());

  it("ejecuta los pasos en orden y devuelve fragmento y tx", async () => {
    const steps: IssueStep[] = [];
    const r = await runIssuance({ ...base, onStep: (s) => steps.push(s) });
    expect(steps).toEqual(["hash", "check", "encrypt", "upload", "register"]);
    expect(r.docHashHex).toMatch(/^[0-9a-f]{64}$/);
    expect(r.fragment).toBe(`c=${r.docHashHex}&k=${"K".repeat(43)}`);
    expect(r.signature?.length).toBeGreaterThan(40);
    expect(r.confirmed).toBe(true);
  });

  it("detecta documento ya registrado", async () => {
    await runIssuance(base);
    await expect(runIssuance(base)).rejects.toMatchObject({ code: "AlreadyIssued" });
  });
});

describe("runIssuance: autorización de subida (A-02)", () => {
  beforeEach(() => __resetMockStore());

  it("Given una wallet con signMessage, When se sube, Then firma el mensaje canónico del doc_hash y lo envía a la API", async () => {
    const signed: Uint8Array[] = [];
    const signMessage = vi.fn(async (message: Uint8Array) => {
      signed.push(message);
      return new Uint8Array(64).fill(9);
    });
    let sentAuth: UploadAuth | undefined;
    const api: VaultApi = {
      ...createMockApi(),
      uploadEncrypted: async (hex, _enc, auth) => {
        sentAuth = auth;
        return { encrypted_uri: `credentials/${hex}.enc` };
      },
    };

    const r = await runIssuance({ ...base, signMessage, api });

    expect(sentAuth?.wallet).toBe(MOCK_AUTHORITY);
    expect(sentAuth?.signature).toMatch(/^[1-9A-HJ-NP-Za-km-z]{64,90}$/);
    expect(signed[0]).toEqual(buildUploadAuthMessage(r.docHashHex, MOCK_AUTHORITY, sentAuth?.issuedAt ?? -1));
  });

  it("Given que la API rechaza la wallet (403), When se emite, Then no se firma la transacción on-chain", async () => {
    const repo = createMockRepository();
    const issueSpy = vi.spyOn(repo, "issueCredential");
    const api: VaultApi = { ...createMockApi(), uploadEncrypted: async () => Promise.reject(new ApiError(403, "403")) };

    const err = await runIssuance({ ...base, repo, api }).catch((e: unknown) => e);

    expect(describeIssueError(err)).toMatch(/registro oficial/);
    expect(issueSpy).not.toHaveBeenCalled();
  });
});

describe("runIssuance: llave nunca perdida tras enviar la tx (A-04)", () => {
  beforeEach(() => __resetMockStore());

  function repoWith(issueCredential: CredentialRepository["issueCredential"]): CredentialRepository {
    return { ...createMockRepository(), issueCredential };
  }

  it("Given una confirmación agotada, When se emite, Then devuelve el enlace con la llave marcado como pendiente", async () => {
    const repo = repoWith(async () => Promise.reject(new TransactionPendingError("PendingSig111")));

    const r = await runIssuance({ ...base, repo });

    expect(r.fragment).toBe(`c=${r.docHashHex}&k=${"K".repeat(43)}`);
    expect(r).toMatchObject({ confirmed: false, signature: "PendingSig111" });
  });

  it("Given que la wallet falla tras aterrizar la tx, When la PDA ya existe con este emisor, Then devuelve el enlace", async () => {
    const real = createMockRepository();
    const repo = repoWith(async (params) => {
      await real.issueCredential(params);
      throw new Error("wallet: connection closed");
    });

    const r = await runIssuance({ ...base, repo });

    expect(r.fragment).toContain("&k=");
    expect(r).toMatchObject({ confirmed: true, signature: null });
    expect(r.credentialAddress).toBeTruthy();
  });

  it("Given un fallo sin PDA creada, When se emite, Then propaga el error (la emisión no ocurrió)", async () => {
    const repo = repoWith(async () => Promise.reject(new VaultError("IssuerInactive")));
    await expect(runIssuance({ ...base, repo })).rejects.toMatchObject({ code: "IssuerInactive" });
  });
});

describe("describeIssueError", () => {
  it("traduce VaultError, ApiError y rechazos de wallet", () => {
    expect(describeIssueError(new VaultError("IssuerInactive"))).toMatch(/suspendida/);
    expect(describeIssueError(new VaultError("IssuerNotApproved"))).toMatch(/aprobó/);
    expect(describeIssueError(new Error("User rejected the request"))).toMatch(/Cancelaste/);
    expect(describeIssueError(new ApiError(413, "413"))).toMatch(/4 MB/);
    expect(describeIssueError(new ApiError(401, "401"))).toMatch(/firma/);
    expect(describeIssueError(null)).toMatch(/No se pudo/);
  });
});
