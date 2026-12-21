import { describe, expect, it } from "vitest";
import { DEPLOYED_PROGRAM_ID, detectDeployEnv, resolveSolanaConfig } from "./config";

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

  it("Given NEXT_PUBLIC_REQUIRE_ISSUER_APPROVAL, Then es opt-in (apagado por defecto)", () => {
    expect(resolveSolanaConfig({}).requireApproval).toBe(false);
    expect(resolveSolanaConfig({ requireApproval: "" }).requireApproval).toBe(false);
    expect(resolveSolanaConfig({ requireApproval: "true" }).requireApproval).toBe(true);
    expect(() => resolveSolanaConfig({ requireApproval: "si" })).toThrow();
  });

  it("Given valores inválidos, When se resuelve, Then Zod los rechaza", () => {
    expect(() => resolveSolanaConfig({ cluster: "testnet" })).toThrow();
    expect(() => resolveSolanaConfig({ useMocks: "yes" })).toThrow();
    expect(() => resolveSolanaConfig({ rpcUrl: "no-es-url" })).toThrow();
    expect(() => resolveSolanaConfig({ programId: "no-base58!" })).toThrow();
  });
});

describe("detectDeployEnv (mocks prohibidos también en Netlify)", () => {
  it("Given Vercel, Then usa VERCEL_ENV (NEXT_PUBLIC_VERCEL_ENV tiene prioridad)", () => {
    expect(detectDeployEnv({ VERCEL_ENV: "production" })).toBe("production");
    expect(detectDeployEnv({ NEXT_PUBLIC_VERCEL_ENV: "preview", VERCEL_ENV: "production" })).toBe("preview");
  });

  it("Given Netlify, Then usa CONTEXT sólo si NETLIFY=true", () => {
    expect(detectDeployEnv({ NETLIFY: "true", CONTEXT: "production" })).toBe("production");
    expect(detectDeployEnv({ NETLIFY: "true", CONTEXT: "deploy-preview" })).toBe("deploy-preview");
    expect(detectDeployEnv({ CONTEXT: "production" })).toBeUndefined();
  });

  it("Given desarrollo local, Then no hay entorno de despliegue", () => {
    expect(detectDeployEnv({})).toBeUndefined();
  });

  it("Given mocks en producción de Netlify, Then el build falla", () => {
    const deployEnv = detectDeployEnv({ NETLIFY: "true", CONTEXT: "production" });
    expect(() => resolveSolanaConfig({ useMocks: "true", deployEnv })).toThrow(/prohibido en producción/);
  });
});
