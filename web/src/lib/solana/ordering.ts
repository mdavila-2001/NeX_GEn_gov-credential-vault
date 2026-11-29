import type { CredentialRecord } from "@/types/credential";

/** Orden descendente por `issuedAt` comparando `bigint` directamente (sin pérdida de precisión de `Number`). */
export function compareByIssuedAtDesc(a: CredentialRecord, b: CredentialRecord): number {
  if (a.account.issuedAt === b.account.issuedAt) return 0;
  return a.account.issuedAt < b.account.issuedAt ? 1 : -1;
}
