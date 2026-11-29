import { connection, NextResponse } from "next/server";
import { serverError } from "@/lib/api/http";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function GET() {
  await connection();

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("issuers")
      .select("wallet_address, legal_name, institution_category, is_verified")
      .order("legal_name", { ascending: true });

    if (error) return serverError("issuers", error, "Error consultando emisores");
    return NextResponse.json(data ?? [], { status: 200 });
  } catch (err) {
    return serverError("issuers", err, "Error consultando emisores");
  }
}
