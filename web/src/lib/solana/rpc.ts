import {
  createSolanaRpc,
  getAddressEncoder,
  getBase58Decoder,
  getBase64Encoder,
  type Address,
  type Base58EncodedBytes,
  type Base64EncodedDataResponse,
} from "@solana/kit";
import type { CredentialRecord, IssuerAccount, IssuerApprovalAccount } from "@/types/credential";
import {
  CREDENTIAL_ACCOUNT_DISCRIMINATOR,
  CREDENTIAL_ISSUER_OFFSET,
  decodeCredentialAccount,
  decodeIssuerAccount,
  decodeIssuerApprovalAccount,
} from "./codecs";
import { PROGRAM_ID, RPC_URL } from "./config";
import { buildIssueCredentialInstruction } from "./instructions/issue";
import { buildRevokeCredentialInstruction } from "./instructions/revoke";
import { compareByIssuedAtDesc } from "./ordering";
import { deriveApprovalPda, deriveCredentialPda, deriveIssuerPda } from "./pda";
import {
  VaultError,
  type CredentialRepository,
  type IssueCredentialParams,
  type RevokeCredentialParams,
  type TxResult,
  type VaultErrorCode,
} from "./repository";
import { COMMITMENT, sendInstruction, type ConfirmOptions, type VaultRpc } from "./transaction";

/** Tamaño exacto de `CredentialAccount` on-chain (8 + INIT_SPACE, ver state.rs). */
export const CREDENTIAL_ACCOUNT_SIZE = 223n;

const toBytes = (data: Base64EncodedDataResponse) => new Uint8Array(getBase64Encoder().encode(data[0]));

/** Base58 de bytes arbitrarios; el decoder devuelve un `string` y aquí sólo se le asigna la marca de tipo. */
const toBase58Bytes = (bytes: Uint8Array): Base58EncodedBytes =>
  getBase58Decoder().decode(bytes) as Base58EncodedBytes;

const ANCHOR_ERROR_BY_CODE: Record<number, VaultErrorCode> = {
  6000: "IssuerInactive",
  6001: "AlreadyRevoked",
  6002: "UriTooLong",
  6003: "NameTooLong",
  6004: "Unauthorized",
  6005: "IssuerNotApproved",
};

/** `AccountNotInitialized` de Anchor (3012 = 0xbc4) con límites de palabra para no casar p. ej. "13012 compute units". */
const ACCOUNT_NOT_INITIALIZED_RE = /\bAccountNotInitialized\b|\b0xbc4\b|\b3012\b/;
const ACCOUNT_IN_USE_RE = /\balready in use\b/i;

const anchorErrorPattern = (codeNum: number, code: VaultErrorCode) =>
  new RegExp(
    String.raw`Custom\(${codeNum}\)|"Custom":${codeNum}\b|\b0x${codeNum.toString(16)}\b|Error Code: ${code}\b`,
    "i",
  );

const ANCHOR_ERROR_PATTERNS = Object.entries(ANCHOR_ERROR_BY_CODE).map(([num, code]) => ({
  code,
  pattern: anchorErrorPattern(Number(num), code),
}));

function jsonReplacer(_key: string, value: unknown): unknown {
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Error) return value.message;
  return value;
}

function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value, jsonReplacer) ?? "";
  } catch {
    // Estructuras circulares: el texto del error sigue disponible vía `err.message`.
    return "";
  }
}

function errorText(err: unknown): string {
  if (!(err instanceof Error)) return safeStringify(err ?? "");
  const { logs, cause } = err as Error & { logs?: unknown };
  return `${err.message} ${safeStringify(logs ?? cause ?? "")}`;
}

/**
 * Translates raw Solana / Anchor RPC simulation or send errors into semantic `VaultError` codes
 * so Devnet flows match mock error messages across `/emitir` and `/panel`.
 * Los códigos personalizados del programa (6000–6004) tienen prioridad sobre los genéricos.
 */
export function mapRpcErrorToVaultError(err: unknown): unknown {
  if (err instanceof VaultError) return err;
  const rawText = errorText(err);

  const custom = ANCHOR_ERROR_PATTERNS.find(({ pattern }) => pattern.test(rawText));
  if (custom) return new VaultError(custom.code, `Error on-chain: ${custom.code}`);
  if (ACCOUNT_IN_USE_RE.test(rawText)) return new VaultError("AlreadyIssued", "Credencial ya registrada en Solana");
  if (ACCOUNT_NOT_INITIALIZED_RE.test(rawText)) {
    return new VaultError("IssuerNotRegistered", "Institución no registrada en Solana");
  }
  return err;
}

export interface RpcRepositoryOptions {
  rpcUrl?: string;
  programId?: Address;
  /** Cliente RPC inyectable (tests); por defecto `createSolanaRpc(rpcUrl)`. */
  rpc?: VaultRpc;
  confirm?: ConfirmOptions;
}

export function createRpcRepository(options: RpcRepositoryOptions = {}): CredentialRepository {
  const programId = options.programId ?? PROGRAM_ID;
  const rpc = options.rpc ?? createSolanaRpc(options.rpcUrl ?? RPC_URL);

  async function fetchOwned(addr: Address): Promise<Uint8Array | null> {
    const { value } = await rpc.getAccountInfo(addr, { encoding: "base64", commitment: COMMITMENT }).send();
    if (value?.owner !== programId) return null;
    return toBytes(value.data);
  }

  async function credentialAddress(docHash: Uint8Array): Promise<Address> {
    return (await deriveCredentialPda(docHash, programId)).address;
  }

  return {
    mode: "rpc",

    async getCredential(docHash) {
      const address = await credentialAddress(docHash);
      const data = await fetchOwned(address);
      return data ? { address, account: decodeCredentialAccount(data) } : null;
    },

    async getIssuer(authority): Promise<IssuerAccount | null> {
      const { address } = await deriveIssuerPda(authority, programId);
      const data = await fetchOwned(address);
      return data ? decodeIssuerAccount(data) : null;
    },

    async getApproval(authority): Promise<IssuerApprovalAccount | null> {
      const { address } = await deriveApprovalPda(authority, programId);
      const data = await fetchOwned(address);
      return data ? decodeIssuerApprovalAccount(data) : null;
    },

    async listByIssuer(issuer): Promise<CredentialRecord[]> {
      const accounts = await rpc
        .getProgramAccounts(programId, {
          encoding: "base64",
          commitment: COMMITMENT,
          filters: [
            { dataSize: CREDENTIAL_ACCOUNT_SIZE },
            { memcmp: { offset: 0n, bytes: toBase58Bytes(CREDENTIAL_ACCOUNT_DISCRIMINATOR), encoding: "base58" } },
            {
              memcmp: {
                offset: BigInt(CREDENTIAL_ISSUER_OFFSET),
                bytes: toBase58Bytes(new Uint8Array(getAddressEncoder().encode(issuer))),
                encoding: "base58",
              },
            },
          ],
        })
        .send();
      return accounts
        .map(({ pubkey, account }) => ({ address: pubkey, account: decodeCredentialAccount(toBytes(account.data)) }))
        .sort(compareByIssuedAtDesc);
    },

    async issueCredential(params: IssueCredentialParams): Promise<TxResult> {
      try {
        const ix = await buildIssueCredentialInstruction({ authority: params.signer, ...params }, programId);
        const signature = await sendInstruction(rpc, params.signer, ix, options.confirm);
        return { signature, credentialAddress: await credentialAddress(params.docHash) };
      } catch (err) {
        throw mapRpcErrorToVaultError(err);
      }
    },

    async revokeCredential(params: RevokeCredentialParams): Promise<TxResult> {
      try {
        const ix = await buildRevokeCredentialInstruction({ issuer: params.signer, docHash: params.docHash }, programId);
        const signature = await sendInstruction(rpc, params.signer, ix, options.confirm);
        return { signature, credentialAddress: await credentialAddress(params.docHash) };
      } catch (err) {
        throw mapRpcErrorToVaultError(err);
      }
    },
  };
}
