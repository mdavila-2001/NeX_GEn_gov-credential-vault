/** Adaptador de producción del veredicto de auditoría: Solana real + directorio de Supabase. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { isVerifiedIssuer } from "@/lib/api/issuerDirectory";
import { resolveVerificationVerdict, type ServerVerdict } from "@/lib/api/verificationVerdict";
import { fromHex } from "@/lib/crypto";
import { isApprovalInForce } from "@/lib/solana/approval";
import { REQUIRE_ISSUER_APPROVAL } from "@/lib/solana/config";
import { createRpcRepository } from "@/lib/solana/rpc";

export function computeServerVerdict(docHashHex: string, supabase: SupabaseClient): Promise<ServerVerdict> {
  const repo = createRpcRepository();
  return resolveVerificationVerdict(fromHex(docHashHex), {
    getCredential: (docHash) => repo.getCredential(docHash),
    isVerifiedIssuer: (wallet) => isVerifiedIssuer(supabase, wallet),
    isIssuerActive: async (wallet) => (await repo.getIssuer(wallet))?.isActive === true,
    isIssuerApproved: async (wallet) =>
      REQUIRE_ISSUER_APPROVAL ? isApprovalInForce(await repo.getApproval(wallet), true) : true,
  });
}
