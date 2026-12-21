/**
 * Puerto de acceso a la Capa 2 (Solana). La UI depende SÓLO de esta interfaz;
 * `rpc.ts` habla con la red real y `mock.ts` simula el programa en localStorage.
 *
 * ⚠️ Archivo de contrato compartido entre sesiones: no modificar sin coordinar.
 */
import type { Address, TransactionSendingSigner } from "@solana/kit";
import type { CredentialRecord, CredentialType, IssuerAccount, IssuerApprovalAccount } from "@/types/credential";

/** Códigos alineados con `#[error_code]` del programa (docs/contrato-onchain.md §1.5). */
export type VaultErrorCode =
  | "IssuerInactive"
  | "IssuerNotRegistered"
  | "AlreadyIssued"
  | "AlreadyRevoked"
  | "UriTooLong"
  | "NameTooLong"
  | "Unauthorized"
  | "IssuerNotApproved"
  | "NotFound"
  | "NotImplemented";

export class VaultError extends Error {
  constructor(
    public readonly code: VaultErrorCode,
    message?: string,
  ) {
    super(message ?? code);
    this.name = "VaultError";
  }
}

export interface IssueCredentialParams {
  signer: TransactionSendingSigner;
  docHash: Uint8Array;
  credentialType: CredentialType;
  encryptedUri: string;
}

export interface RevokeCredentialParams {
  signer: TransactionSendingSigner;
  docHash: Uint8Array;
}

export interface TxResult {
  /** Firma base58 de la transacción. */
  signature: string;
  credentialAddress: Address;
}

export interface CredentialRepository {
  readonly mode: "rpc" | "mock";
  /** null si la PDA no existe (documento alterado o no registrado). */
  getCredential(docHash: Uint8Array): Promise<CredentialRecord | null>;
  /** null si la institución no está registrada. */
  getIssuer(authority: Address): Promise<IssuerAccount | null>;
  /** null si el administrador no aprobó al emisor (programa v2) o el programa aún es v1. */
  getApproval(authority: Address): Promise<IssuerApprovalAccount | null>;
  listByIssuer(issuer: Address): Promise<CredentialRecord[]>;
  issueCredential(params: IssueCredentialParams): Promise<TxResult>;
  revokeCredential(params: RevokeCredentialParams): Promise<TxResult>;
}
