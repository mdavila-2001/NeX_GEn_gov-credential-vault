/**
 * Tipos espejo del programa Anchor `gov_credential_vault`.
 * Fuente de verdad: docs/contrato-onchain.md — no cambiar sin actualizar el contrato.
 * Los valores numéricos de los enums son el índice Borsh (u8) en Rust.
 */
import type { Address } from "@solana/kit";

export enum InstitutionCategory {
  MinEdu = 0,
  University = 1,
  Segip = 2,
}

export enum CredentialType {
  AcademicDegree = 0,
  BaccalaureateDiploma = 1,
  SegipCertificate = 2,
  PropertyTitle = 3,
}

export enum CredentialStatus {
  Active = 0,
  Revoked = 1,
}

/** Resultado del verificador público (también se guarda en `verification_logs`). */
export type VerificationResult = "VALID" | "TAMPERED" | "REVOKED";

export interface IssuerAccount {
  authority: Address;
  category: InstitutionCategory;
  name: string;
  isActive: boolean;
  bump: number;
}

export interface CredentialAccount {
  /** SHA-256 del PDF original (32 bytes). */
  docHash: Uint8Array;
  /** Wallet authority de la institución emisora. */
  issuer: Address;
  credentialType: CredentialType;
  encryptedUri: string;
  status: CredentialStatus;
  /** Unix timestamp en segundos. */
  issuedAt: bigint;
  /** Unix timestamp en segundos; 0n si no fue revocada. */
  revokedAt: bigint;
  bump: number;
}

/** Aprobación de un emisor por el administrador del programa (PDA `["approval", authority]`, v2). */
export interface IssuerApprovalAccount {
  authority: Address;
  /** Unix segundos de la primera aprobación. */
  approvedAt: bigint;
  /** Unix segundos en que se retiró la aprobación; 0n mientras está vigente. */
  revokedAt: bigint;
  bump: number;
}

/** Credencial junto con la dirección de su PDA. */
export interface CredentialRecord {
  address: Address;
  account: CredentialAccount;
}

/** Fila de la tabla `issuers` en Supabase (Capa 3). */
export interface IssuerProfile {
  wallet_address: string;
  legal_name: string;
  institution_category: string;
  is_verified: boolean;
}

export const CREDENTIAL_TYPE_LABELS: Record<CredentialType, string> = {
  [CredentialType.AcademicDegree]: "Título académico",
  [CredentialType.BaccalaureateDiploma]: "Diploma de bachiller",
  [CredentialType.SegipCertificate]: "Certificado SEGIP",
  [CredentialType.PropertyTitle]: "Título de propiedad",
};

export const INSTITUTION_CATEGORY_LABELS: Record<InstitutionCategory, string> = {
  [InstitutionCategory.MinEdu]: "Ministerio de Educación",
  [InstitutionCategory.University]: "Universidad",
  [InstitutionCategory.Segip]: "SEGIP",
};

export const MAX_ISSUER_NAME_LEN = 64;
export const MAX_ENCRYPTED_URI_LEN = 128;
