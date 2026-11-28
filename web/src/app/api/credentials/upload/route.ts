import { NextResponse, type NextRequest } from "next/server";
import { docHashHexSchema, validateEncryptedBlob } from "@/lib/api/schemas";
import { CREDENTIALS_BUCKET, getSupabaseAdmin } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Payload multipart/form-data inválido" }, { status: 400 });
  }

  const rawHash = formData.get("doc_hash_hex");
  const parsedHash = docHashHexSchema.safeParse(rawHash);
  if (!parsedHash.success) {
    return NextResponse.json(
      { error: "doc_hash_hex inválido", details: parsedHash.error.flatten() },
      { status: 400 },
    );
  }

  const file = formData.get("file");
  if (!file || typeof file === "string") {
    return NextResponse.json({ error: "Campo file (blob .enc) requerido" }, { status: 400 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const blobCheck = validateEncryptedBlob(bytes);
  if (!blobCheck.ok) {
    return NextResponse.json({ error: blobCheck.error }, { status: 400 });
  }

  const objectPath = `${parsedHash.data}.enc`;

  try {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.storage
      .from(CREDENTIALS_BUCKET)
      .upload(objectPath, bytes, {
        contentType: "application/octet-stream",
        upsert: false,
      });

    if (error) {
      const msg = error.message || "Error subiendo archivo cifrado";
      const isConflict = /already exists|duplicate/i.test(msg);
      return NextResponse.json({ error: msg }, { status: isConflict ? 409 : 500 });
    }

    return NextResponse.json(
      { encrypted_uri: `${CREDENTIALS_BUCKET}/${objectPath}` },
      { status: 201 },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error interno de almacenamiento";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
