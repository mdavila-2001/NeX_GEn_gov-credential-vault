import { NextResponse, type NextRequest } from "next/server";
import { serverError } from "@/lib/api/http";
import { walletAddressSchema } from "@/lib/api/schemas";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ wallet_address: string }> },
) {
  const { wallet_address } = await context.params;
  const parsed = walletAddressSchema.safeParse(wallet_address);
  if (!parsed.success) {
    return NextResponse.json({ error: "wallet_address inválida" }, { status: 400 });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("issuers")
      .select("wallet_address, legal_name, institution_category, is_verified")
      .eq("wallet_address", parsed.data)
      .maybeSingle();

    if (error) return serverError("issuer", error, "Error consultando emisor");
    if (!data) {
      return NextResponse.json({ error: "Institución emisora no encontrada" }, { status: 404 });
    }
    return NextResponse.json(data, { status: 200 });
  } catch (err) {
    return serverError("issuer", err, "Error consultando emisor");
  }
}
