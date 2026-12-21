import "../zodConfig";
import { address, type Address } from "@solana/kit";
import { z } from "zod";

export type Cluster = "devnet" | "localnet" | "mainnet";

/** Program ID desplegado en Devnet (`declare_id!` de anchor/programs/gov_credential_vault/src/lib.rs). */
export const DEPLOYED_PROGRAM_ID = "3Z5F3GtxhGVSNFvPJyWisd1aqYoLDaUBTtjKKsMqh4ko";

const DEFAULT_RPC_BY_CLUSTER: Record<Cluster, string> = {
  devnet: "https://api.devnet.solana.com",
  localnet: "http://127.0.0.1:8899",
  mainnet: "https://api.mainnet-beta.solana.com",
};

const blankToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const optional = <T extends z.ZodType>(schema: T) => z.preprocess(blankToUndefined, schema.optional());

const publicEnvSchema = z.object({
  cluster: optional(z.enum(["devnet", "localnet", "mainnet"])),
  rpcUrl: optional(z.url()),
  programId: optional(z.string().trim()),
  useMocks: optional(z.enum(["true", "false"])),
  requireApproval: optional(z.enum(["true", "false"])),
  deployEnv: optional(z.string()),
});

/** Variables públicas sin procesar (tal como llegan de `process.env`). */
export interface PublicEnv {
  cluster?: string;
  rpcUrl?: string;
  programId?: string;
  useMocks?: string;
  requireApproval?: string;
  deployEnv?: string;
}

export interface SolanaConfig {
  cluster: Cluster;
  rpcUrl: string;
  programId: Address;
  useMocks: boolean;
  /** Exige una `IssuerApproval` vigente (programa v2) para considerar válido a un emisor. */
  requireApproval: boolean;
}

/**
 * Valida las variables públicas y resuelve la configuración. El modo mock es opt-in explícito
 * (`NEXT_PUBLIC_USE_MOCKS=true`) y queda prohibido en el despliegue de producción (Vercel o Netlify):
 * en ese caso el build falla en vez de servir datos simulados.
 */
export function resolveSolanaConfig(env: PublicEnv): SolanaConfig {
  const parsed = publicEnvSchema.parse(env);
  const useMocks = parsed.useMocks === "true";
  if (useMocks && parsed.deployEnv === "production") {
    throw new Error("NEXT_PUBLIC_USE_MOCKS=true está prohibido en producción: configura Devnet real.");
  }
  const cluster = parsed.cluster ?? "devnet";
  return {
    cluster,
    rpcUrl: parsed.rpcUrl ?? DEFAULT_RPC_BY_CLUSTER[cluster],
    programId: address(parsed.programId ?? DEPLOYED_PROGRAM_ID),
    useMocks,
    requireApproval: parsed.requireApproval === "true",
  };
}

/**
 * Entorno de despliegue según la plataforma: Vercel (`VERCEL_ENV`) o Netlify (`CONTEXT`, que sólo se
 * considera con `NETLIFY=true` porque `CONTEXT` es un nombre genérico). El despliegue real usa Netlify
 * (netlify.toml), así que sin esto la prohibición de mocks en producción nunca se activaba.
 */
export function detectDeployEnv(env: Record<string, string | undefined>): string | undefined {
  const vercel = env.NEXT_PUBLIC_VERCEL_ENV ?? env.VERCEL_ENV;
  if (vercel) return vercel;
  return env.NETLIFY === "true" ? env.CONTEXT : undefined;
}

// Accesos literales: Next.js sólo inlinea `process.env.NEXT_PUBLIC_*` escritos así en el bundle cliente.
const config = resolveSolanaConfig({
  cluster: process.env.NEXT_PUBLIC_SOLANA_CLUSTER,
  rpcUrl: process.env.NEXT_PUBLIC_SOLANA_RPC_URL,
  programId: process.env.NEXT_PUBLIC_PROGRAM_ID,
  useMocks: process.env.NEXT_PUBLIC_USE_MOCKS,
  requireApproval: process.env.NEXT_PUBLIC_REQUIRE_ISSUER_APPROVAL,
  deployEnv: detectDeployEnv(process.env),
});

export const CLUSTER: Cluster = config.cluster;
export const RPC_URL: string = config.rpcUrl;
export const PROGRAM_ID: Address = config.programId;
/** Modo mock (localStorage/IndexedDB). Sólo activo con `NEXT_PUBLIC_USE_MOCKS=true` fuera de producción. */
export const USE_MOCKS: boolean = config.useMocks;
/**
 * Programa v2 (docs/diseno-aprobacion-emisores-onchain.md): sólo los emisores con `IssuerApproval` vigente
 * se consideran válidos. Debe activarse DESPUÉS de desplegar el programa y aprobar a los emisores legítimos;
 * contra el programa v1 (sin aprobaciones) dejaría todo como "no verificado". Apagado por defecto.
 */
export const REQUIRE_ISSUER_APPROVAL: boolean = config.requireApproval;

/** Identificador de cadena Wallet Standard. */
export const WALLET_CHAIN = `solana:${CLUSTER}` as const;

export function explorerUrl(kind: "address" | "tx", value: string): string {
  const base = `https://explorer.solana.com/${kind}/${value}`;
  if (CLUSTER === "mainnet") return base;
  if (CLUSTER === "localnet") return `${base}?cluster=custom&customUrl=${encodeURIComponent(RPC_URL)}`;
  return `${base}?cluster=devnet`;
}
