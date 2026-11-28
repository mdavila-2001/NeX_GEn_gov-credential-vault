import { beforeEach, describe, expect, it, vi } from "vitest";
import { CredentialType } from "@/types/credential";

vi.mock("@/lib/crypto", async (orig) => ({
  ...(await orig<typeof import("@/lib/crypto")>()),
  generateKey: vi.fn(async () => ({}) as CryptoKey),
  encryptFile: vi.fn(async () => new Uint8Array([1, 2, 3])),
  exportKeyB64u: vi.fn(async () => "K".repeat(43)),
  buildVaultFragment: vi.fn(({ docHashHex, keyB64u }: { docHashHex: string; keyB64u: string }) => `c=${docHashHex}&k=${keyB64u}`),
}));

import { __resetMockStore } from "@/lib/mock-store";
import { MOCK_AUTHORITY, VaultError } from "@/lib/solana";
import { describeIssueError, runIssuance, type IssueStep } from "./issueFlow";

const signer = { address: MOCK_AUTHORITY, signAndSendTransactions: async () => [] };
const file = () => new Blob([new Uint8Array([37, 80, 68, 70])], { type: "application/pdf" });

describe("runIssuance", () => {
  beforeEach(() => __resetMockStore());

  it("ejecuta los pasos en orden y devuelve fragmento y tx", async () => {
    const steps: IssueStep[] = [];
    const r = await runIssuance({ file: file(), credentialType: CredentialType.AcademicDegree, signer, onStep: (s) => steps.push(s) });
    expect(steps).toEqual(["hash", "check", "encrypt", "upload", "register"]);
    expect(r.docHashHex).toMatch(/^[0-9a-f]{64}$/);
    expect(r.fragment).toBe(`c=${r.docHashHex}&k=${"K".repeat(43)}`);
    expect(r.signature.length).toBeGreaterThan(40);
  });

  it("detecta documento ya registrado", async () => {
    await runIssuance({ file: file(), credentialType: CredentialType.AcademicDegree, signer });
    await expect(
      runIssuance({ file: file(), credentialType: CredentialType.AcademicDegree, signer }),
    ).rejects.toMatchObject({ code: "AlreadyIssued" });
  });
});

describe("describeIssueError", () => {
  it("traduce VaultError", () => {
    expect(describeIssueError(new VaultError("IssuerInactive"))).toMatch(/suspendida/);
    expect(describeIssueError(new Error("User rejected the request"))).toMatch(/Cancelaste/);
    expect(describeIssueError(null)).toMatch(/No se pudo/);
  });
});
