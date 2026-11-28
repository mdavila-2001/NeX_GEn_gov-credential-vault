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
import {
  VaultError,
  type CredentialRepository,
  type IssueCredentialParams,
  type RevokeCredentialParams,
  type TxResult,
  type VaultErrorCode,
} from "./repository";
import { sendInstruction } from "./transaction";

const toBytes = (data: Base64EncodedDataResponse) => new Uint8Array(getBase64Encoder().encode(data[0]));

const ANCHOR_ERROR_BY_CODE: Record<number, VaultErrorCode> = {
  6000: "IssuerInactive",
  6001: "AlreadyRevoked",
  6002: "UriTooLong",
  6003: "NameTooLong",
  6004: "Unauthorized",
};

function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value, (_, v) =>
      typeof v === "bigint" ? v.toString() : v instanceof Error ? v.message : v,
    );
  } catch {
    return "";
  }
}

/**
 * Translates raw Solana / Anchor RPC simulation or send errors into semantic `VaultError` codes
 * so Devnet flows match mock error messages across `/emitir` and `/panel`.
 */
export function mapRpcErrorToVaultError(err: unknown): unknown {
  if (err instanceof VaultError) return err;

  const extra =
    err instanceof Error
      ? safeStringify((err as { logs?: unknown; cause?: unknown }).logs ?? (err as { cause?: unknown }).cause ?? "")
      : safeStringify(err ?? "");
  const rawText = err instanceof Error ? `${err.message} ${extra}` : extra;

  if (/already in use/i.test(rawText)) {
    return new VaultError("AlreadyIssued", "Credencial ya registrada en Solana");
  }
  if (/AccountNotInitialized|0xbc4|3012/.test(rawText)) {
    return new VaultError("IssuerNotRegistered", "Institución no registrada en Solana");
  }

  for (const [numStr, code] of Object.entries(ANCHOR_ERROR_BY_CODE)) {
    const codeNum = Number(numStr);
    const hex = `0x${codeNum.toString(16)}`;
    const pattern = new RegExp(`Custom\\(${codeNum}\\)|"Custom":${codeNum}|\\b${hex}\\b|Error Code: ${code}\\b`, "i");
    if (pattern.test(rawText)) {
      return new VaultError(code, `Error on-chain: ${code}`);
    }
  }

  return err;
}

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
      return accounts
        .map(({ pubkey, account }) => ({
          address: pubkey,
          account: decodeCredentialAccount(toBytes(account.data)),
        }))
        .sort((a, b) => Number(b.account.issuedAt - a.account.issuedAt));
    },

    async issueCredential(params: IssueCredentialParams): Promise<TxResult> {
      try {
        const ix = await buildIssueCredentialInstruction({ authority: params.signer, ...params });
        const signature = await sendInstruction(params.signer, ix);
        const { address } = await deriveCredentialPda(params.docHash, programId);
        return { signature, credentialAddress: address };
      } catch (err) {
        throw mapRpcErrorToVaultError(err);
      }
    },

    async revokeCredential(params: RevokeCredentialParams): Promise<TxResult> {
      try {
        const ix = await buildRevokeCredentialInstruction({ issuer: params.signer, docHash: params.docHash });
        const signature = await sendInstruction(params.signer, ix);
        const { address } = await deriveCredentialPda(params.docHash, programId);
        return { signature, credentialAddress: address };
      } catch (err) {
        throw mapRpcErrorToVaultError(err);
      }
    },
  };
}
