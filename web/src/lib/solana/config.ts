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
  deployEnv: optional(z.string()),
});

/** Variables públicas sin procesar (tal como llegan de `process.env`). */
export interface PublicEnv {
  cluster?: string;
  rpcUrl?: string;
  programId?: string;
  useMocks?: string;
  deployEnv?: string;
}

export interface SolanaConfig {
  cluster: Cluster;
  rpcUrl: string;
  programId: Address;
  useMocks: boolean;
}

/**
 * Valida las variables públicas y resuelve la configuración. El modo mock es opt-in explícito
 * (`NEXT_PUBLIC_USE_MOCKS=true`) y queda prohibido en el despliegue de producción de Vercel:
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
  };
}

// Accesos literales: Next.js sólo inlinea `process.env.NEXT_PUBLIC_*` escritos así en el bundle cliente.
const config = resolveSolanaConfig({
  cluster: process.env.NEXT_PUBLIC_SOLANA_CLUSTER,
  rpcUrl: process.env.NEXT_PUBLIC_SOLANA_RPC_URL,
  programId: process.env.NEXT_PUBLIC_PROGRAM_ID,
  useMocks: process.env.NEXT_PUBLIC_USE_MOCKS,
  deployEnv: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.VERCEL_ENV,
});

export const CLUSTER: Cluster = config.cluster;
export const RPC_URL: string = config.rpcUrl;
export const PROGRAM_ID: Address = config.programId;
/** Modo mock (localStorage/IndexedDB). Sólo activo con `NEXT_PUBLIC_USE_MOCKS=true` fuera de producción. */
export const USE_MOCKS: boolean = config.useMocks;

/** Identificador de cadena Wallet Standard. */
export const WALLET_CHAIN = `solana:${CLUSTER}` as const;

export function explorerUrl(kind: "address" | "tx", value: string): string {
  const base = `https://explorer.solana.com/${kind}/${value}`;
  if (CLUSTER === "mainnet") return base;
  if (CLUSTER === "localnet") return `${base}?cluster=custom&customUrl=${encodeURIComponent(RPC_URL)}`;
  return `${base}?cluster=devnet`;
}
