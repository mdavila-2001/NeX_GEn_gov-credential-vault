import { createHash } from "node:crypto";
import { address } from "@solana/kit";
import { beforeEach, describe, expect, it } from "vitest";
import { CredentialStatus, CredentialType, InstitutionCategory } from "@/types/credential";
import { __resetMockStore } from "../mock-store";
import {
  CREDENTIAL_ACCOUNT_DISCRIMINATOR,
  CREDENTIAL_ISSUER_OFFSET,
  ISSUE_CREDENTIAL_DISCRIMINATOR,
  ISSUER_ACCOUNT_DISCRIMINATOR,
  ISSUER_APPROVAL_DISCRIMINATOR,
  REVOKE_CREDENTIAL_DISCRIMINATOR,
  decodeCredentialAccount,
  decodeIssuerAccount,
  decodeIssuerApprovalAccount,
  encodeCredentialAccount,
  encodeIssuerAccount,
  encodeIssuerApprovalAccount,
} from "./codecs";
import { MOCK_AUTHORITY, createMockRepository, setMockApproval, setMockIssuer } from "./mock";
import { deriveApprovalPda, deriveConfigPda, deriveCredentialPda, deriveIssuerPda } from "./pda";
import { isApprovalInForce } from "./approval";
import { VaultError } from "./repository";

const disc = (s: string) => new Uint8Array(createHash("sha256").update(s).digest().subarray(0, 8));
const OTHER = address("4Nd1mBQtrMJVYVfKf2PJy9NZUZdTAsp7D4xWLs4gDB4T");
const docHash = (n: number) => new Uint8Array(32).fill(n);

describe("discriminadores Anchor", () => {
  it("coinciden con sha256(namespace:name)[..8]", () => {
    expect(ISSUER_ACCOUNT_DISCRIMINATOR).toEqual(disc("account:IssuerAccount"));
    expect(CREDENTIAL_ACCOUNT_DISCRIMINATOR).toEqual(disc("account:CredentialAccount"));
    expect(ISSUER_APPROVAL_DISCRIMINATOR).toEqual(disc("account:IssuerApproval"));
    expect(ISSUE_CREDENTIAL_DISCRIMINATOR).toEqual(disc("global:issue_credential"));
    expect(REVOKE_CREDENTIAL_DISCRIMINATOR).toEqual(disc("global:revoke_credential"));
  });
});

describe("codecs", () => {
  it("CredentialAccount: roundtrip y `issuer` en offset 40", () => {
    const account = {
      docHash: docHash(9),
      issuer: MOCK_AUTHORITY,
      credentialType: CredentialType.SegipCertificate,
      encryptedUri: "credentials/abc.enc",
      status: CredentialStatus.Active,
      issuedAt: 1_700_000_000n,
      revokedAt: 0n,
      bump: 254,
    };
    const data = encodeCredentialAccount(account);
    expect(decodeCredentialAccount(data)).toEqual(account);
    const issuerBytes = data.subarray(CREDENTIAL_ISSUER_OFFSET, CREDENTIAL_ISSUER_OFFSET + 32);
    expect(encodeCredentialAccount({ ...account, issuer: OTHER }).subarray(40, 72)).not.toEqual(issuerBytes);
    expect(data[72]).toBe(CredentialType.SegipCertificate);
    expect(data.length).toBeLessThanOrEqual(223);
  });

  it("IssuerAccount: roundtrip", () => {
    const issuer = { authority: OTHER, category: InstitutionCategory.Segip, name: "SEGIP", isActive: true, bump: 1 };
    expect(decodeIssuerAccount(encodeIssuerAccount(issuer))).toEqual(issuer);
  });

  it("IssuerApproval: roundtrip de 57 bytes (8 + 32 + 8 + 8 + 1) y rechazo de otro discriminador", () => {
    const approval = { authority: OTHER, approvedAt: 1_700_000_000n, revokedAt: 0n, bump: 254 };
    const bytes = encodeIssuerApprovalAccount(approval);
    expect(bytes).toHaveLength(57);
    expect(Array.from(bytes.subarray(0, 8))).toEqual(Array.from(ISSUER_APPROVAL_DISCRIMINATOR));
    expect(decodeIssuerApprovalAccount(bytes)).toEqual(approval);
    expect(() => decodeIssuerApprovalAccount(encodeIssuerAccount({
      authority: OTHER, category: InstitutionCategory.Segip, name: "x", isActive: true, bump: 1,
    }))).toThrow();
  });

  it("rechaza discriminador incorrecto", () => {
    expect(() => decodeCredentialAccount(new Uint8Array(100))).toThrow();
  });
});

describe("PDAs", () => {
  it("son deterministas y distintas por doc_hash / authority", async () => {
    const a = await deriveCredentialPda(docHash(1));
    expect((await deriveCredentialPda(docHash(1))).address).toBe(a.address);
    expect((await deriveCredentialPda(docHash(2))).address).not.toBe(a.address);
    expect((await deriveIssuerPda(MOCK_AUTHORITY)).address).not.toBe((await deriveIssuerPda(OTHER)).address);
    await expect(deriveCredentialPda(new Uint8Array(31))).rejects.toThrow();
  });
});

describe("PDAs del programa v2", () => {
  it("approval y config son deterministas y distintas por authority", async () => {
    const a = await deriveApprovalPda(MOCK_AUTHORITY);
    expect(a).toEqual(await deriveApprovalPda(MOCK_AUTHORITY));
    expect(a.address).not.toBe((await deriveApprovalPda(OTHER)).address);
    expect(a.address).not.toBe((await deriveIssuerPda(MOCK_AUTHORITY)).address);
    expect((await deriveConfigPda()).address).not.toBe(a.address);
  });
});

describe("isApprovalInForce", () => {
  const approval = (revokedAt: bigint) => ({ authority: OTHER, approvedAt: 1n, revokedAt, bump: 1 });
  it("con la bandera apagada (programa v1) siempre se cumple", () => {
    expect(isApprovalInForce(null, false)).toBe(true);
    expect(isApprovalInForce(approval(5n), false)).toBe(true);
  });
  it("con la bandera encendida falla cerrado: sin cuenta o retirada no hay aprobación", () => {
    expect(isApprovalInForce(null, true)).toBe(false);
    expect(isApprovalInForce(approval(5n), true)).toBe(false);
    expect(isApprovalInForce(approval(0n), true)).toBe(true);
  });
});

describe("repositorio mock (reglas del programa)", () => {
  beforeEach(() => __resetMockStore());
  const signer = (addr = MOCK_AUTHORITY) => ({ address: addr, signAndSendTransactions: async () => [] });

  it("emitir → leer → revocar", async () => {
    const repo = createMockRepository();
    expect(await repo.getCredential(docHash(3))).toBeNull();
    await repo.issueCredential({
      signer: signer(),
      docHash: docHash(3),
      credentialType: CredentialType.AcademicDegree,
      encryptedUri: "credentials/x.enc",
    });
    const rec = await repo.getCredential(docHash(3));
    expect(rec?.account.status).toBe(CredentialStatus.Active);
    expect(rec?.account.issuer).toBe(MOCK_AUTHORITY);
    expect(await repo.listByIssuer(MOCK_AUTHORITY)).toHaveLength(1);
    expect(await repo.listByIssuer(OTHER)).toHaveLength(0);

    await expect(repo.revokeCredential({ signer: signer(OTHER), docHash: docHash(3) })).rejects.toMatchObject({
      code: "Unauthorized",
    });
    await repo.revokeCredential({ signer: signer(), docHash: docHash(3) });
    const revoked = await repo.getCredential(docHash(3));
    expect(revoked?.account.status).toBe(CredentialStatus.Revoked);
    expect(revoked?.account.revokedAt).toBeGreaterThan(0n);
    await expect(repo.revokeCredential({ signer: signer(), docHash: docHash(3) })).rejects.toMatchObject({
      code: "AlreadyRevoked",
    });
  });

  it("v2: no permite emitir sin aprobación vigente (IssuerNotApproved) y vuelve a permitirlo al reaprobar", async () => {
    const repo = createMockRepository();
    const signer = { address: OTHER } as never;
    const base = { signer, credentialType: CredentialType.AcademicDegree, encryptedUri: "credentials/x.enc" };

    setMockApproval(OTHER, null);
    await expect(repo.issueCredential({ ...base, docHash: docHash(5) })).rejects.toMatchObject({ code: "IssuerNotApproved" });
    expect(await repo.getApproval(OTHER)).toBeNull();

    setMockApproval(OTHER, { revoked: true });
    await expect(repo.issueCredential({ ...base, docHash: docHash(5) })).rejects.toMatchObject({ code: "IssuerNotApproved" });

    setMockApproval(OTHER, { revoked: false });
    await expect(repo.issueCredential({ ...base, docHash: docHash(5) })).resolves.toBeTruthy();
    expect((await repo.getApproval(OTHER))?.revokedAt).toBe(0n);
  });

  it("no permite registrar dos veces ni emitir con institución suspendida", async () => {
    const repo = createMockRepository();
    const params = { signer: signer(), docHash: docHash(4), credentialType: CredentialType.PropertyTitle, encryptedUri: "u" };
    await repo.issueCredential(params);
    await expect(repo.issueCredential(params)).rejects.toBeInstanceOf(VaultError);
    setMockIssuer(OTHER, { isActive: false });
    await expect(repo.issueCredential({ ...params, signer: signer(OTHER), docHash: docHash(5) })).rejects.toMatchObject({
      code: "IssuerInactive",
    });
  });
});
