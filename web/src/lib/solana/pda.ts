import {
  getAddressEncoder,
  getProgramDerivedAddress,
  getUtf8Encoder,
  type Address,
} from "@solana/kit";
import { PROGRAM_ID } from "./config";

export const ISSUER_SEED = "issuer";
export const CREDENTIAL_SEED = "credential";

/** PDA `["credential", doc_hash]`. Búsqueda O(1): misma entrada → misma dirección. */
export async function deriveCredentialPda(
  docHash: Uint8Array,
  programId: Address = PROGRAM_ID,
): Promise<{ address: Address; bump: number }> {
  if (docHash.length !== 32) throw new Error(`doc_hash debe tener 32 bytes (recibido ${docHash.length})`);
  const [pda, bump] = await getProgramDerivedAddress({
    programAddress: programId,
    seeds: [getUtf8Encoder().encode(CREDENTIAL_SEED), docHash],
  });
  return { address: pda, bump };
}

/** PDA `["issuer", authority]`. */
export async function deriveIssuerPda(
  authority: Address,
  programId: Address = PROGRAM_ID,
): Promise<{ address: Address; bump: number }> {
  const [pda, bump] = await getProgramDerivedAddress({
    programAddress: programId,
    seeds: [getUtf8Encoder().encode(ISSUER_SEED), getAddressEncoder().encode(authority)],
  });
  return { address: pda, bump };
}
