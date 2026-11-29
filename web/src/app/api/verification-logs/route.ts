import type { SupabaseClient } from "@supabase/supabase-js";
import { connection, NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { clientIp, serverError } from "@/lib/api/http";
import { docHashHexSchema, verificationLogSchema } from "@/lib/api/schemas";
import type { ServerVerdict } from "@/lib/api/verificationVerdict";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { verificationLogRateLimiter } from "./limiter";
import { computeServerVerdict } from "./verdict";

const LOG_COLUMNS = "id, doc_hash_hex, credential_type, verification_result, verified_at";

type VerificationLogInput = z.infer<typeof verificationLogSchema>;

const fail = (error: string, status: number, headers?: HeadersInit) =>
  NextResponse.json({ error }, { status, headers });

async function readJson(request: NextRequest): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

/**
 * Registra una verificación (M-03). El navegador sólo aporta el `doc_hash_hex` y el resultado que
 * observó; el servidor recalcula el veredicto contra Solana y el directorio y únicamente guarda
 * filas coherentes con la cadena, con el tipo de credencial leído on-chain.
 */
export async function POST(request: NextRequest) {
  const rate = verificationLogRateLimiter.check(clientIp(request.headers));
  if (!rate.allowed) {
    return fail("Demasiados registros de verificación", 429, { "Retry-After": String(rate.retryAfterSecs) });
  }

  const rawBody = await readJson(request);
  if (rawBody === undefined) return fail("JSON inválido", 400);

  const parsed = verificationLogSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Payload de auditoría inválido", details: z.flattenError(parsed.error) },
      { status: 400 },
    );
  }

  try {
    return await recordVerifiedLog(getSupabaseAdmin(), parsed.data);
  } catch (err) {
    return serverError("verification-logs", err, "Error registrando auditoría");
  }
}

async function recordVerifiedLog(supabase: SupabaseClient, claim: VerificationLogInput): Promise<NextResponse> {
  let verdict: ServerVerdict;
  try {
    verdict = await computeServerVerdict(claim.doc_hash_hex, supabase);
  } catch (err) {
    return serverError("verification-logs", err, "No se pudo confirmar el estado on-chain de la credencial", 503);
  }

  if (verdict.result === "UNVERIFIED_ISSUER") {
    return fail("La credencial pertenece a un emisor no verificado y no se registra en la auditoría", 422);
  }
  if (verdict.result !== claim.verification_result) {
    return fail("El resultado informado no coincide con el estado on-chain de la credencial", 409);
  }

  const row = { doc_hash_hex: claim.doc_hash_hex, credential_type: verdict.credentialType, verification_result: verdict.result };
  const { data, error } = await supabase.from("verification_logs").insert(row).select(LOG_COLUMNS).single();
  if (error) return serverError("verification-logs", error, "Error registrando auditoría");
  return NextResponse.json(data, { status: 201 });
}

export async function GET(request: NextRequest) {
  await connection();

  const docHashParam = request.nextUrl.searchParams.get("doc_hash_hex");
  let validatedHash: string | null = null;
  if (docHashParam !== null) {
    const parsedHash = docHashHexSchema.safeParse(docHashParam);
    if (!parsedHash.success) {
      return NextResponse.json({ error: "doc_hash_hex inválido" }, { status: 400 });
    }
    validatedHash = parsedHash.data;
  }

  try {
    const supabase = getSupabaseAdmin();
    let query = supabase.from("verification_logs").select(LOG_COLUMNS).order("verified_at", { ascending: false }).limit(50);
    if (validatedHash) query = query.eq("doc_hash_hex", validatedHash);

    const { data, error } = await query;
    if (error) return serverError("verification-logs", error, "Error consultando logs");
    return NextResponse.json(data ?? [], { status: 200 });
  } catch (err) {
    return serverError("verification-logs", err, "Error consultando logs");
  }
}
