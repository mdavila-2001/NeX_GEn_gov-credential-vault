import { NextResponse, type NextRequest } from "next/server";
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

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!data) {
      return NextResponse.json({ error: "Institución emisora no encontrada" }, { status: 404 });
    }

    return NextResponse.json(data, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error consultando emisor";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
