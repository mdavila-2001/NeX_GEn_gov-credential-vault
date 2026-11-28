import { address } from "@solana/kit";
import { describe, expect, it } from "vitest";
import { CredentialStatus, CredentialType, type CredentialRecord } from "@/types/credential";
import { VaultError } from "@/lib/solana/repository";
import {
  DEFAULT_FILTERS,
  abbreviateHash,
  countCredentials,
  describeRevokeError,
  filterCredentials,
  formatUnixDate,
  hexToBytes,
  toHex,
} from "./panelLogic";

const A = address("US517G5965aydkZ46HS38QLi7UQiSojurfbQfKCELFx");
const rec = (fill: number, type: CredentialType, status: CredentialStatus): CredentialRecord => ({
  address: A,
  account: {
    docHash: new Uint8Array(32).fill(fill),
    issuer: A,
    credentialType: type,
    encryptedUri: "x",
    status,
    issuedAt: 1_700_000_000n,
    revokedAt: status === CredentialStatus.Revoked ? 1_700_001_000n : 0n,
    bump: 255,
  },
});
const data = [
  rec(0xaa, CredentialType.AcademicDegree, CredentialStatus.Active),
  rec(0xbb, CredentialType.AcademicDegree, CredentialStatus.Revoked),
  rec(0xcc, CredentialType.PropertyTitle, CredentialStatus.Active),
];

describe("panelLogic", () => {
  it("toHex / hexToBytes roundtrip", () => {
    const b = new Uint8Array([0, 1, 254, 255]);
    expect(toHex(b)).toBe("0001feff");
    expect(hexToBytes("0001FEFF")).toEqual(b);
    expect(() => hexToBytes("abc")).toThrow();
    expect(() => hexToBytes("zz")).toThrow();
  });

  it("abbreviateHash", () => {
    expect(abbreviateHash("a".repeat(64))).toBe(`${"a".repeat(8)}…${"a".repeat(8)}`);
    expect(abbreviateHash("abcd")).toBe("abcd");
  });

  it("contadores", () => {
    expect(countCredentials(data)).toEqual({ total: 3, active: 2, revoked: 1 });
    expect(countCredentials([])).toEqual({ total: 0, active: 0, revoked: 0 });
  });

  it("filtros por estado, tipo y huella", () => {
    expect(filterCredentials(data, DEFAULT_FILTERS)).toHaveLength(3);
    expect(filterCredentials(data, { ...DEFAULT_FILTERS, status: "active" })).toHaveLength(2);
    expect(filterCredentials(data, { ...DEFAULT_FILTERS, status: "revoked" })).toHaveLength(1);
    expect(filterCredentials(data, { ...DEFAULT_FILTERS, type: CredentialType.PropertyTitle })).toHaveLength(1);
    // type 0 (AcademicDegree) no debe confundirse con "sin filtro"
    expect(filterCredentials(data, { ...DEFAULT_FILTERS, type: CredentialType.AcademicDegree })).toHaveLength(2);
    expect(filterCredentials(data, { ...DEFAULT_FILTERS, query: " BBbb " })).toHaveLength(1);
    expect(filterCredentials(data, { ...DEFAULT_FILTERS, query: "dd" })).toHaveLength(0);
    expect(
      filterCredentials(data, { status: "active", type: CredentialType.AcademicDegree, query: "aa" }),
    ).toHaveLength(1);
  });

  it("formatUnixDate", () => {
    expect(formatUnixDate(0n)).toBe("—");
    expect(formatUnixDate(1_700_000_000n)).toMatch(/2023/);
  });

  it("describeRevokeError", () => {
    expect(describeRevokeError(new VaultError("Unauthorized"))).toMatch(/no es la institución emisora/);
    expect(describeRevokeError(new VaultError("AlreadyRevoked"))).toMatch(/ya había sido revocada/);
    expect(describeRevokeError(new VaultError("NotImplemented"))).toMatch(/aún no está disponible/);
    expect(describeRevokeError(new Error("boom"))).toMatch(/boom/);
    expect(describeRevokeError(null)).toMatch(/Inténtalo/);
  });
});
