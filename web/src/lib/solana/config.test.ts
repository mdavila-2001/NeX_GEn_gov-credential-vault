import { describe, expect, it } from "vitest";
import { DEPLOYED_PROGRAM_ID, resolveSolanaConfig } from "./config";

describe("resolveSolanaConfig (A-01: sin fallback silencioso a mock)", () => {
  it("Given variables ausentes, When se resuelve, Then usa Devnet real y el Program ID desplegado", () => {
    const cfg = resolveSolanaConfig({});
    expect(cfg.useMocks).toBe(false);
    expect(cfg.programId).toBe(DEPLOYED_PROGRAM_ID);
    expect(cfg.cluster).toBe("devnet");
    expect(cfg.rpcUrl).toBe("https://api.devnet.solana.com");
  });

  it("Given variables vacías (como en Vercel), When se resuelve, Then se tratan como ausentes", () => {
    const cfg = resolveSolanaConfig({ programId: " ", useMocks: "", cluster: "", rpcUrl: "" });
    expect(cfg.useMocks).toBe(false);
    expect(cfg.programId).toBe(DEPLOYED_PROGRAM_ID);
  });

  it("Given NEXT_PUBLIC_USE_MOCKS=true fuera de producción, When se resuelve, Then el mock es opt-in explícito", () => {
    expect(resolveSolanaConfig({ useMocks: "true", deployEnv: "preview" }).useMocks).toBe(true);
    expect(resolveSolanaConfig({ useMocks: "true" }).useMocks).toBe(true);
  });

  it("Given mocks en producción de Vercel, When se resuelve, Then falla en lugar de servir datos simulados", () => {
    expect(() => resolveSolanaConfig({ useMocks: "true", deployEnv: "production" })).toThrow(/prohibido en producción/);
  });

  it("Given valores inválidos, When se resuelve, Then Zod los rechaza", () => {
    expect(() => resolveSolanaConfig({ cluster: "testnet" })).toThrow();
    expect(() => resolveSolanaConfig({ useMocks: "yes" })).toThrow();
    expect(() => resolveSolanaConfig({ rpcUrl: "no-es-url" })).toThrow();
    expect(() => resolveSolanaConfig({ programId: "no-base58!" })).toThrow();
  });
});
