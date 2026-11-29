import { createSolanaRpc, type Address } from "@solana/kit";
import { NextResponse, type NextRequest } from "next/server";
import { serverError } from "@/lib/api/http";
import { MAX_UPLOAD_REQUEST_BYTES, docHashHexSchema, validateEncryptedBlob } from "@/lib/api/schemas";
import { isVerifiedIssuer } from "@/lib/api/issuerDirectory";
import { verifyUploadAuth } from "@/lib/api/uploadAuthServer";
import { fromHex } from "@/lib/crypto";
import { PROGRAM_ID, RPC_URL, USE_MOCKS } from "@/lib/solana/config";
import { deriveCredentialPda } from "@/lib/solana/pda";
import { COMMITMENT } from "@/lib/solana/transaction";
import { CREDENTIALS_BUCKET, getSupabaseAdmin } from "@/lib/supabase/server";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

async function isCredentialAnchoredOnChain(docHashHex: string): Promise<boolean> {
  if (USE_MOCKS) return true;
  try {
    const rpc = createSolanaRpc(RPC_URL);
    const { address } = await deriveCredentialPda(fromHex(docHashHex), PROGRAM_ID);
    const { value } = await rpc.getAccountInfo(address, { encoding: "base64", commitment: COMMITMENT }).send();
    return value?.owner === PROGRAM_ID;
  } catch (err) {
    // Fallo de RPC: se asume anclada para mantener upsert=false (nunca sobrescribir por error).
    console.error(`[api:upload] consulta RPC falló: ${err instanceof Error ? err.message : "desconocido"}`);
    return true;
  }
}

function declaredBodyTooLarge(request: NextRequest): boolean {
  const declared = Number(request.headers.get("content-length"));
  return Number.isFinite(declared) && declared > MAX_UPLOAD_REQUEST_BYTES;
}

async function readFormData(request: NextRequest): Promise<FormData | null> {
  try {
    return await request.formData();
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  if (declaredBodyTooLarge(request)) return fail("El archivo cifrado supera el límite de 4 MiB", 413);

  const formData = await readFormData(request);
  if (!formData) return fail("Payload multipart/form-data inválido", 400);

  const parsedHash = docHashHexSchema.safeParse(formData.get("doc_hash_hex"));
  if (!parsedHash.success) return fail("doc_hash_hex inválido", 400);
  const docHashHex = parsedHash.data;

  const auth = await verifyUploadAuth(docHashHex, {
    wallet: formData.get("wallet"),
    issued_at: formData.get("issued_at"),
    signature: formData.get("signature"),
  });
  if (!auth.ok) return fail(auth.error, auth.status);

  const file = formData.get("file");
  if (!file || typeof file === "string") return fail("Campo file (blob .enc) requerido", 400);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const blobCheck = validateEncryptedBlob(bytes);
  if (!blobCheck.ok) return fail(blobCheck.error, blobCheck.status);

  return storeEncryptedBlob(docHashHex, bytes, auth.wallet);
}

async function storeEncryptedBlob(docHashHex: string, bytes: Uint8Array, wallet: Address): Promise<NextResponse> {
  const objectPath = `${docHashHex}.enc`;
  try {
    const supabase = getSupabaseAdmin();
    if (!(await isVerifiedIssuer(supabase, wallet))) {
      return fail("La wallet no figura como institución emisora verificada", 403);
    }
    // Si el emisor canceló la firma en Solana antes de anclar la PDA, se permite reemplazar el .enc huérfano.
    const anchored = await isCredentialAnchoredOnChain(docHashHex);
    const { error } = await supabase.storage
      .from(CREDENTIALS_BUCKET)
      .upload(objectPath, bytes, { contentType: "application/octet-stream", upsert: !anchored });

    if (error) {
      const isConflict = /already exists|duplicate/i.test(error.message ?? "");
      if (isConflict) return fail("Ya existe un archivo cifrado para este documento", 409);
      return serverError("upload", error, "Error subiendo archivo cifrado");
    }
    return NextResponse.json({ encrypted_uri: `${CREDENTIALS_BUCKET}/${objectPath}` }, { status: 201 });
  } catch (err) {
    return serverError("upload", err, "Error interno de almacenamiento");
  }
}
