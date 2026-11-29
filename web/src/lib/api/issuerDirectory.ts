/** Directorio oficial de emisores (tabla `issuers`). Sólo servidor: requiere el cliente service role. */
import type { Address } from "@solana/kit";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Sólo instituciones del directorio oficial (`issuers.is_verified = true`) se consideran emisores confiables. */
export async function isVerifiedIssuer(supabase: SupabaseClient, wallet: Address): Promise<boolean> {
  const { data, error } = await supabase
    .from("issuers")
    .select("wallet_address, is_verified")
    .eq("wallet_address", wallet)
    .maybeSingle<{ wallet_address: string; is_verified: boolean }>();
  if (error) throw new Error(`Consulta de emisor falló: ${error.message}`);
  return data?.is_verified === true;
}
