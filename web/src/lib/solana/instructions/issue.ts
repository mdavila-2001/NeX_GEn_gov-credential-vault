/**
 * Constructor de la instrucción `issue_credential`.
 * DUEÑO: sesión C (Emisión). Contrato: docs/contrato-onchain.md §1.3.
 */
import type { Instruction, TransactionSigner } from "@solana/kit";
import type { CredentialType } from "@/types/credential";
import { VaultError } from "../repository";

export interface BuildIssueCredentialInput {
  authority: TransactionSigner;
  docHash: Uint8Array;
  credentialType: CredentialType;
  encryptedUri: string;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function buildIssueCredentialInstruction(input: BuildIssueCredentialInput): Promise<Instruction> {
  throw new VaultError("NotImplemented", "buildIssueCredentialInstruction: pendiente (sesión C)");
}
