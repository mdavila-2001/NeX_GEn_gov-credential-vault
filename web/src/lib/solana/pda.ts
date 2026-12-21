import {
  getAddressEncoder,
  getProgramDerivedAddress,
  getUtf8Encoder,
  type Address,
} from "@solana/kit";
import { PROGRAM_ID } from "./config";

export const ISSUER_SEED = "issuer";
export const CREDENTIAL_SEED = "credential";
export const APPROVAL_SEED = "approval";
export const CONFIG_SEED = "config";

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

/** PDA `["approval", authority]` (programa v2): aprobación del administrador para un emisor. */
export async function deriveApprovalPda(
  authority: Address,
  programId: Address = PROGRAM_ID,
): Promise<{ address: Address; bump: number }> {
  const [pda, bump] = await getProgramDerivedAddress({
    programAddress: programId,
    seeds: [getUtf8Encoder().encode(APPROVAL_SEED), getAddressEncoder().encode(authority)],
  });
  return { address: pda, bump };
}

/** PDA `["config"]` (programa v2): configuración con el administrador. */
export async function deriveConfigPda(programId: Address = PROGRAM_ID): Promise<{ address: Address; bump: number }> {
  const [pda, bump] = await getProgramDerivedAddress({
    programAddress: programId,
    seeds: [getUtf8Encoder().encode(CONFIG_SEED)],
  });
  return { address: pda, bump };
}
