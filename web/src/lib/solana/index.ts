import { USE_MOCKS } from "./config";
import { createMockRepository } from "./mock";
import type { CredentialRepository } from "./repository";
import { createRpcRepository } from "./rpc";

let instance: CredentialRepository | null = null;

/** Repositorio activo según `NEXT_PUBLIC_USE_MOCKS`. Úsalo siempre desde la UI. */
export function getCredentialRepository(): CredentialRepository {
  instance ??= USE_MOCKS ? createMockRepository() : createRpcRepository();
  return instance;
}

export * from "./config";
export { isApprovalInForce } from "./approval";
export * from "./pda";
export * from "./repository";
export { MOCK_AUTHORITY } from "./mock";
export { TransactionPendingError } from "./transaction";
