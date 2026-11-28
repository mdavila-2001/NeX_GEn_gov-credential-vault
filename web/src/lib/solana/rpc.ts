import {
  createSolanaRpc,
  getBase58Decoder,
  getBase64Encoder,
  type Address,
  type Base58EncodedBytes,
  type Base64EncodedDataResponse,
} from "@solana/kit";
import type { CredentialRecord, IssuerAccount } from "@/types/credential";
import {
  CREDENTIAL_ACCOUNT_DISCRIMINATOR,
  CREDENTIAL_ISSUER_OFFSET,
  decodeCredentialAccount,
  decodeIssuerAccount,
} from "./codecs";
import { PROGRAM_ID, RPC_URL } from "./config";
import { buildIssueCredentialInstruction } from "./instructions/issue";
import { buildRevokeCredentialInstruction } from "./instructions/revoke";
import { deriveCredentialPda, deriveIssuerPda } from "./pda";
import type { CredentialRepository, IssueCredentialParams, RevokeCredentialParams, TxResult } from "./repository";
import { sendInstruction } from "./transaction";

const toBytes = (data: Base64EncodedDataResponse) => new Uint8Array(getBase64Encoder().encode(data[0]));

export function createRpcRepository(rpcUrl: string = RPC_URL, programId: Address = PROGRAM_ID): CredentialRepository {
  const rpc = createSolanaRpc(rpcUrl);

  async function fetchOwned(addr: Address): Promise<Uint8Array | null> {
    const { value } = await rpc.getAccountInfo(addr, { encoding: "base64" }).send();
    if (!value || value.owner !== programId) return null;
    return toBytes(value.data);
  }

  return {
    mode: "rpc",

    async getCredential(docHash) {
      const { address } = await deriveCredentialPda(docHash, programId);
      const data = await fetchOwned(address);
      return data ? { address, account: decodeCredentialAccount(data) } : null;
    },

    async getIssuer(authority): Promise<IssuerAccount | null> {
      const { address } = await deriveIssuerPda(authority, programId);
      const data = await fetchOwned(address);
      return data ? decodeIssuerAccount(data) : null;
    },

    async listByIssuer(issuer): Promise<CredentialRecord[]> {
      const disc = getBase58Decoder().decode(CREDENTIAL_ACCOUNT_DISCRIMINATOR) as Base58EncodedBytes;
      const accounts = await rpc
        .getProgramAccounts(programId, {
          encoding: "base64",
          filters: [
            { memcmp: { offset: 0n, bytes: disc, encoding: "base58" } },
            {
              memcmp: {
                offset: BigInt(CREDENTIAL_ISSUER_OFFSET),
                bytes: issuer as unknown as Base58EncodedBytes,
                encoding: "base58",
              },
            },
          ],
        })
        .send();
      return accounts.map(({ pubkey, account }) => ({
        address: pubkey,
        account: decodeCredentialAccount(toBytes(account.data)),
      }));
    },

    async issueCredential(params: IssueCredentialParams): Promise<TxResult> {
      const ix = await buildIssueCredentialInstruction({ authority: params.signer, ...params });
      const signature = await sendInstruction(params.signer, ix);
      const { address } = await deriveCredentialPda(params.docHash, programId);
      return { signature, credentialAddress: address };
    },

    async revokeCredential(params: RevokeCredentialParams): Promise<TxResult> {
      const ix = await buildRevokeCredentialInstruction({ issuer: params.signer, docHash: params.docHash });
      const signature = await sendInstruction(params.signer, ix);
      const { address } = await deriveCredentialPda(params.docHash, programId);
      return { signature, credentialAddress: address };
    },
  };
}
