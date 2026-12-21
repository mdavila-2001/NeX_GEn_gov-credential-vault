import { AccountRole } from "@solana/kit";
import { describe, expect, it } from "vitest";
import { CredentialType } from "@/types/credential";
import { ISSUE_CREDENTIAL_DISCRIMINATOR } from "../codecs";
import { PROGRAM_ID } from "../config";
import { MOCK_AUTHORITY } from "../mock";
import { deriveApprovalPda, deriveCredentialPda, deriveIssuerPda } from "../pda";
import { buildIssueCredentialInstruction } from "./issue";

const authority = { address: MOCK_AUTHORITY, signAndSendTransactions: async () => [] };
const docHash = Uint8Array.from({ length: 32 }, (_, i) => i + 1);

describe("buildIssueCredentialInstruction", () => {
  it("serializa data: discriminador + doc_hash + u8 + string Borsh", async () => {
    const uri = "credentials/ñ.enc";
    const ix = await buildIssueCredentialInstruction({
      authority,
      docHash,
      credentialType: CredentialType.PropertyTitle,
      encryptedUri: uri,
    });
    const utf8 = new TextEncoder().encode(uri);
    const expected = new Uint8Array([
      ...ISSUE_CREDENTIAL_DISCRIMINATOR,
      ...docHash,
      3,
      utf8.length,
      0,
      0,
      0,
      ...utf8,
    ]);
    expect(Array.from(ix.data!)).toEqual(Array.from(expected));
    expect(ix.programAddress).toBe(PROGRAM_ID);
  });

  it("ordena cuentas y roles según el contrato", async () => {
    const ix = await buildIssueCredentialInstruction({
      authority,
      docHash,
      credentialType: CredentialType.AcademicDegree,
      encryptedUri: "x",
    });
    const accounts = ix.accounts!;
    expect(accounts).toHaveLength(5);
    expect(accounts[0]).toMatchObject({
      address: (await deriveCredentialPda(docHash)).address,
      role: AccountRole.WRITABLE,
    });
    expect(accounts[1]).toMatchObject({
      address: (await deriveIssuerPda(MOCK_AUTHORITY)).address,
      role: AccountRole.READONLY,
    });
    expect(accounts[2]).toMatchObject({ address: MOCK_AUTHORITY, role: AccountRole.WRITABLE_SIGNER });
    expect(accounts[3]).toMatchObject({ address: "11111111111111111111111111111111", role: AccountRole.READONLY });
    // v2: aprobación del admin al final (el orden de las cuatro primeras no cambia).
    expect(accounts[4]).toMatchObject({
      address: (await deriveApprovalPda(MOCK_AUTHORITY)).address,
      role: AccountRole.READONLY,
    });
  });

  it("rechaza doc_hash de longitud inválida", async () => {
    await expect(
      buildIssueCredentialInstruction({
        authority,
        docHash: new Uint8Array(31),
        credentialType: CredentialType.AcademicDegree,
        encryptedUri: "x",
      }),
    ).rejects.toThrow();
  });
});
