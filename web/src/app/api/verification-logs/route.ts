import { connection, NextResponse, type NextRequest } from "next/server";
import { docHashHexSchema, verificationLogSchema } from "@/lib/api/schemas";
import { getSupabaseAdmin } from "@/lib/supabase/server";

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
      { error: "Payload de auditoría inválido", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("verification_logs")
      .insert(parsed.data)
      .select("id, doc_hash_hex, credential_type, verification_result, verified_at")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error registrando auditoría";
    return NextResponse.json({ error: message }, { status: 500 });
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
    let query = supabase
      .from("verification_logs")
      .select("id, doc_hash_hex, credential_type, verification_result, verified_at")
      .order("verified_at", { ascending: false })
      .limit(50);

    if (validatedHash) {
      query = query.eq("doc_hash_hex", validatedHash);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data ?? [], { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error consultando logs";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
