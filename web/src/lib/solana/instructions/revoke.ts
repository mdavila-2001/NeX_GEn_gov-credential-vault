/**
 * Constructor de la instrucción `revoke_credential`.
 * Contrato: docs/contrato-onchain.md §1.3.
 *
 * Cuentas (orden del struct `#[derive(Accounts)]`):
 *   0. credential — writable (PDA `["credential", doc_hash]`)
 *   1. issuer     — signer   (wallet authority emisora)
 * Datos: sólo el discriminador (sin argumentos).
 */
import {
  AccountRole,
  type AccountMeta,
  type AccountSignerMeta,
  type Address,
  type Instruction,
  type TransactionSigner,
} from "@solana/kit";
import { REVOKE_CREDENTIAL_DISCRIMINATOR } from "../codecs";
import { PROGRAM_ID } from "../config";
import { deriveCredentialPda } from "../pda";

export interface BuildRevokeCredentialInput {
  issuer: TransactionSigner;
  docHash: Uint8Array;
}

export async function buildRevokeCredentialInstruction(
  input: BuildRevokeCredentialInput,
  programId: Address = PROGRAM_ID,
): Promise<Instruction> {
  const { address: credential } = await deriveCredentialPda(input.docHash, programId);
  const accounts: (AccountMeta | AccountSignerMeta)[] = [
    { address: credential, role: AccountRole.WRITABLE },
    { address: input.issuer.address, role: AccountRole.READONLY_SIGNER, signer: input.issuer },
  ];
  return {
    programAddress: programId,
    accounts,
    data: new Uint8Array(REVOKE_CREDENTIAL_DISCRIMINATOR),
  };
}
