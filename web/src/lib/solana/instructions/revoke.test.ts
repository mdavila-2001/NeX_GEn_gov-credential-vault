import { AccountRole, type TransactionSigner } from "@solana/kit";
import { describe, expect, it } from "vitest";
import { REVOKE_CREDENTIAL_DISCRIMINATOR } from "../codecs";
import { PROGRAM_ID } from "../config";
import { MOCK_AUTHORITY } from "../mock";
import { deriveCredentialPda } from "../pda";
import { buildRevokeCredentialInstruction } from "./revoke";

const issuer = { address: MOCK_AUTHORITY } as unknown as TransactionSigner;
const docHash = new Uint8Array(32).fill(7);

describe("buildRevokeCredentialInstruction", () => {
  it("datos = sólo el discriminador (8 bytes)", async () => {
    const ix = await buildRevokeCredentialInstruction({ issuer, docHash });
    expect(ix.programAddress).toBe(PROGRAM_ID);
    expect(ix.data).toEqual(REVOKE_CREDENTIAL_DISCRIMINATOR);
    expect(ix.data).toHaveLength(8);
  });

  it("cuentas: credential (writable) e issuer (signer) en ese orden", async () => {
    const ix = await buildRevokeCredentialInstruction({ issuer, docHash });
    const { address: pda } = await deriveCredentialPda(docHash);
    expect(ix.accounts).toHaveLength(2);
    expect(ix.accounts![0]).toEqual({ address: pda, role: AccountRole.WRITABLE });
    expect(ix.accounts![1]).toMatchObject({ address: MOCK_AUTHORITY, role: AccountRole.READONLY_SIGNER, signer: issuer });
  });

  it("rechaza hashes que no miden 32 bytes", async () => {
    await expect(buildRevokeCredentialInstruction({ issuer, docHash: new Uint8Array(5) })).rejects.toThrow();
  });
});
