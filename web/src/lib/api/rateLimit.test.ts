import { describe, expect, it } from "vitest";
import { createRateLimiter } from "./rateLimit";

describe("createRateLimiter", () => {
  it("Given una ventana de 2 por minuto, When se excede y luego vence, Then bloquea y después reabre", () => {
    let now = 0;
    const limiter = createRateLimiter({ limit: 2, windowMs: 60_000, now: () => now });

    expect(limiter.check("ip").allowed).toBe(true);
    expect(limiter.check("ip").allowed).toBe(true);
    expect(limiter.check("ip")).toEqual({ allowed: false, retryAfterSecs: 60 });
    expect(limiter.check("otra-ip").allowed).toBe(true);

    now = 60_000;
    expect(limiter.check("ip").allowed).toBe(true);
  });

  it("Given el máximo de claves, When llegan claves nuevas, Then purga ventanas vencidas (sin crecer sin límite)", () => {
    let now = 0;
    const limiter = createRateLimiter({ limit: 1, windowMs: 1_000, now: () => now, maxKeys: 2 });
    limiter.check("a");
    limiter.check("b");
    now = 2_000;
    expect(limiter.check("c").allowed).toBe(true);
    expect(limiter.check("a").allowed).toBe(true);
  });
});
