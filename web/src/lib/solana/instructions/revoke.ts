/**
 * Constructor de la instrucción `revoke_credential`.
 * DUEÑO: sesión D (Panel + revocación). Contrato: docs/contrato-onchain.md §1.3.
 */
import type { Instruction, TransactionSigner } from "@solana/kit";
import { VaultError } from "../repository";

export interface BuildRevokeCredentialInput {
  issuer: TransactionSigner;
  docHash: Uint8Array;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function buildRevokeCredentialInstruction(input: BuildRevokeCredentialInput): Promise<Instruction> {
  throw new VaultError("NotImplemented", "buildRevokeCredentialInstruction: pendiente (sesión D)");
}
