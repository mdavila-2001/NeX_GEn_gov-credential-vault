import { connection, NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { serverError } from "@/lib/api/http";
import { docHashHexSchema, verificationLogSchema } from "@/lib/api/schemas";
import { getSupabaseAdmin } from "@/lib/supabase/server";

const LOG_COLUMNS = "id, doc_hash_hex, credential_type, verification_result, verified_at";

export async function POST(request: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const parsed = verificationLogSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Payload de auditoría inválido", details: z.flattenError(parsed.error) },
      { status: 400 },
    );
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.from("verification_logs").insert(parsed.data).select(LOG_COLUMNS).single();
    if (error) return serverError("verification-logs", error, "Error registrando auditoría");
    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    return serverError("verification-logs", err, "Error registrando auditoría");
  }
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
