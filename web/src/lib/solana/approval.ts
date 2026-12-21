import type { IssuerApprovalAccount } from "@/types/credential";

/**
 * Regla de aprobación de emisores (programa v2). Con la bandera apagada (programa v1, sin aprobaciones)
 * siempre se cumple; con la bandera encendida falla cerrado: sin cuenta o con `revokedAt != 0` no hay aprobación.
 */
export function isApprovalInForce(approval: IssuerApprovalAccount | null, required: boolean): boolean {
  if (!required) return true;
  return approval !== null && approval.revokedAt === 0n;
}
