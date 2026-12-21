/** Utilidades de respuesta para route handlers (sólo servidor). */
import { NextResponse } from "next/server";

function describe(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "object" && err !== null && "message" in err) return String(err.message);
  return "error desconocido";
}

/**
 * Registra el error con contexto en el servidor y devuelve al cliente un mensaje genérico:
 * nunca se filtran mensajes internos (Supabase, variables de entorno) ni stack traces.
 */
export function serverError(context: string, err: unknown, publicMessage: string, status = 500): NextResponse {
  console.error(`[api:${context}] ${describe(err)}`);
  return NextResponse.json({ error: publicMessage }, { status });
}

/** IP del cliente tras el proxy de Netlify (`x-forwarded-for` → primer salto). */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip")?.trim() || "unknown";
}
