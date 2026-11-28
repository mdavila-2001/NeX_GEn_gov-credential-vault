import { address, type Address } from "@solana/kit";

export type Cluster = "devnet" | "localnet" | "mainnet";

/** Placeholder hasta que Fernando ejecute `anchor keys sync` (ver docs/contrato-onchain.md §1.6). */
const PLACEHOLDER_PROGRAM_ID = "11111111111111111111111111111111";

export const CLUSTER: Cluster =
  (process.env.NEXT_PUBLIC_SOLANA_CLUSTER as Cluster | undefined) ?? "devnet";

export const RPC_URL: string =
  process.env.NEXT_PUBLIC_SOLANA_RPC_URL ??
  (CLUSTER === "localnet" ? "http://127.0.0.1:8899" : "https://api.devnet.solana.com");

export const PROGRAM_ID: Address = address(
  process.env.NEXT_PUBLIC_PROGRAM_ID ?? PLACEHOLDER_PROGRAM_ID,
);

/** Modo mock: sin RPC ni API reales; estado en localStorage. Por defecto activo mientras no haya programa desplegado. */
export const USE_MOCKS: boolean = process.env.NEXT_PUBLIC_USE_MOCKS
  ? process.env.NEXT_PUBLIC_USE_MOCKS === "true"
  : PROGRAM_ID === PLACEHOLDER_PROGRAM_ID;

/** Identificador de cadena Wallet Standard. */
export const WALLET_CHAIN = `solana:${CLUSTER === "mainnet" ? "mainnet" : CLUSTER === "localnet" ? "localnet" : "devnet"}` as const;

export function explorerUrl(kind: "address" | "tx", value: string): string {
  const base = `https://explorer.solana.com/${kind}/${value}`;
  if (CLUSTER === "mainnet") return base;
  if (CLUSTER === "localnet") return `${base}?cluster=custom&customUrl=${encodeURIComponent(RPC_URL)}`;
  return `${base}?cluster=devnet`;
}
