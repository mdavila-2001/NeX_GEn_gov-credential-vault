import { connection, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function GET() {
  await connection();

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("issuers")
      .select("wallet_address, legal_name, institution_category, is_verified")
      .order("legal_name", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data ?? [], { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error consultando emisores";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
