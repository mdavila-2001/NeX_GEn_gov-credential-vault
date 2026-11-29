import { NextResponse, type NextRequest } from "next/server";
import { serverError } from "@/lib/api/http";
import { docHashHexSchema } from "@/lib/api/schemas";
import { CREDENTIALS_BUCKET, getSupabaseAdmin } from "@/lib/supabase/server";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ doc_hash_hex: string }> },
) {
  const { doc_hash_hex } = await context.params;
  const parsed = docHashHexSchema.safeParse(doc_hash_hex);
  if (!parsed.success) {
    return NextResponse.json({ error: "doc_hash_hex inválido" }, { status: 400 });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.storage
      .from(CREDENTIALS_BUCKET)
      .download(`${parsed.data}.enc`);

    if (error || !data) {
      return NextResponse.json({ error: "Archivo cifrado no encontrado" }, { status: 404 });
    }

    const buffer = await data.arrayBuffer();
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/octet-stream",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    return serverError("credential-file", err, "Error descargando archivo cifrado");
  }
}
