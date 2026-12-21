/**
 * Constructor de la instrucción `issue_credential`.
 * Contrato: docs/contrato-onchain.md §1.3 (y §1.7 para la cuenta `issuer_approval` del programa v2).
 */
import {
  AccountRole,
  address,
  addCodecSizePrefix,
  fixCodecSize,
  getBytesCodec,
  getStructCodec,
  getU32Codec,
  getU8Codec,
  getUtf8Codec,
  type AccountMeta,
  type Address,
  type AccountSignerMeta,
  type Instruction,
  type TransactionSigner,
} from "@solana/kit";
import type { CredentialType } from "@/types/credential";
import { ISSUE_CREDENTIAL_DISCRIMINATOR } from "../codecs";
import { PROGRAM_ID } from "../config";
import { deriveApprovalPda, deriveCredentialPda, deriveIssuerPda } from "../pda";

const SYSTEM_PROGRAM = address("11111111111111111111111111111111");

export interface BuildIssueCredentialInput {
  authority: TransactionSigner;
  docHash: Uint8Array;
  credentialType: CredentialType;
  encryptedUri: string;
}

const argsCodec = getStructCodec([
  ["docHash", fixCodecSize(getBytesCodec(), 32)],
  ["credentialType", getU8Codec()],
  ["encryptedUri", addCodecSizePrefix(getUtf8Codec(), getU32Codec())],
]);

/** data = discriminador(8) ‖ doc_hash(32) ‖ credential_type(u8) ‖ u32 LE len ‖ utf8. */
export async function buildIssueCredentialInstruction(
  input: BuildIssueCredentialInput,
  programId: Address = PROGRAM_ID,
): Promise<Instruction<string, readonly (AccountMeta | AccountSignerMeta)[]>> {
  const { authority, docHash, credentialType, encryptedUri } = input;
  const [credential, issuer, approval] = await Promise.all([
    deriveCredentialPda(docHash, programId),
    deriveIssuerPda(authority.address, programId),
    deriveApprovalPda(authority.address, programId),
  ]);
  const args = new Uint8Array(argsCodec.encode({ docHash, credentialType, encryptedUri }));
  const data = new Uint8Array(8 + args.length);
  data.set(ISSUE_CREDENTIAL_DISCRIMINATOR, 0);
  data.set(args, 8);
  return {
    programAddress: programId,
    accounts: [
      { address: credential.address, role: AccountRole.WRITABLE },
      { address: issuer.address, role: AccountRole.READONLY },
      { address: authority.address, role: AccountRole.WRITABLE_SIGNER, signer: authority },
      { address: SYSTEM_PROGRAM, role: AccountRole.READONLY },
      // Programa v2: aprobación del admin. El programa v1 ignora cuentas extra, así que es seguro enviarla siempre.
      { address: approval.address, role: AccountRole.READONLY },
    ],
    data,
  };
}
