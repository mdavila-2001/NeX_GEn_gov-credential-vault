import { z } from "zod";
import { describe, expect, it } from "vitest";

describe("zodConfig (CSP sin 'unsafe-eval')", () => {
  it("Given los módulos que crean esquemas, When se importan, Then Zod queda en modo jitless (sin sonda new Function)", async () => {
    await import("./api/schemas");
    expect(z.core.globalConfig.jitless).toBe(true);
  });

  it("Given jitless, When se valida, Then el parseo sigue siendo correcto", async () => {
    const { docHashHexSchema, verificationLogSchema } = await import("./api/schemas");
    expect(docHashHexSchema.safeParse("a".repeat(64)).success).toBe(true);
    expect(docHashHexSchema.safeParse("A".repeat(64)).success).toBe(false);
    expect(
      verificationLogSchema.safeParse({ doc_hash_hex: "a".repeat(64), credential_type: null, verification_result: "TAMPERED" })
        .success,
    ).toBe(true);
  });

  it("Given la config de Solana, When se importa primero, Then también activa jitless antes de crear su esquema", async () => {
    await import("./solana/config");
    expect(z.core.globalConfig.jitless).toBe(true);
  });
});
