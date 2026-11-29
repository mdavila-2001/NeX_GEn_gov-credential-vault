import {
  appendTransactionMessageInstruction,
  createSolanaRpc,
  createTransactionMessage,
  getBase58Decoder,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signAndSendTransactionMessageWithSigners,
  type Instruction,
  type Signature,
  type TransactionSendingSigner,
} from "@solana/kit";

export type VaultRpc = ReturnType<typeof createSolanaRpc>;

export const COMMITMENT = "confirmed" as const;

const CONFIRM_TIMEOUT_MS = 30_000;
const CONFIRM_POLL_MS = 750;

/**
 * La transacción ya fue firmada y enviada, pero no se confirmó dentro del plazo.
 * Puede aterrizar más tarde: quien la reciba NO debe descartar datos asociados (p. ej. la llave).
 */
export class TransactionPendingError extends Error {
  constructor(public readonly signature: string) {
    super("Tiempo de espera agotado confirmando la transacción en Solana.");
    this.name = "TransactionPendingError";
  }
}

export interface ConfirmOptions {
  timeoutMs?: number;
  pollMs?: number;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function waitForConfirmation(rpc: VaultRpc, sig: string, options: ConfirmOptions = {}): Promise<void> {
  const { timeoutMs = CONFIRM_TIMEOUT_MS, pollMs = CONFIRM_POLL_MS } = options;
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const { value } = await rpc.getSignatureStatuses([sig as Signature]).send();
    const status = value[0];
    if (status?.err) {
      throw new Error(`Transacción fallida on-chain: ${JSON.stringify(status.err)}`);
    }
    if (status?.confirmationStatus === "confirmed" || status?.confirmationStatus === "finalized") {
      return;
    }
    await sleep(pollMs);
  }
  throw new TransactionPendingError(sig);
}

/** Firma con la wallet, envía la transacción y espera confirmación en el cluster antes de resolver. */
export async function sendInstruction(
  rpc: VaultRpc,
  signer: TransactionSendingSigner,
  instruction: Instruction,
  options?: ConfirmOptions,
): Promise<string> {
  const { value: latestBlockhash } = await rpc.getLatestBlockhash({ commitment: COMMITMENT }).send();
  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(signer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, m),
    (m) => appendTransactionMessageInstruction(instruction, m),
  );
  const signatureBytes = await signAndSendTransactionMessageWithSigners(message);
  const sig = getBase58Decoder().decode(signatureBytes);
  await waitForConfirmation(rpc, sig, options);
  return sig;
}
