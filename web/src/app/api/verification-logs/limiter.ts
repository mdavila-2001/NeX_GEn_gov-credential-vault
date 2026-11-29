import { createRateLimiter } from "@/lib/api/rateLimit";

/** 30 registros de auditoría por minuto e IP: frena la inundación anónima de `verification_logs`. */
export const verificationLogRateLimiter = createRateLimiter({ limit: 30, windowMs: 60_000 });
