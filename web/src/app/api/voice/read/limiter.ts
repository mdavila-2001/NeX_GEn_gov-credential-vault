import { createRateLimiter } from "@/lib/api/rateLimit";

/** 5 lecturas por minuto e IP: protege la cuota de ElevenLabs frente a ráfagas. */
export const voiceRateLimiter = createRateLimiter({ limit: 5, windowMs: 60_000 });
