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
import { RPC_URL } from "./config";

const CONFIRM_TIMEOUT_MS = 30_000;
const CONFIRM_POLL_MS = 750;

async function waitForConfirmation(rpc: ReturnType<typeof createSolanaRpc>, sig: string): Promise<void> {
  const deadline = Date.now() + CONFIRM_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const { value } = await rpc.getSignatureStatuses([sig as Signature]).send();
    const status = value[0];
    if (status?.err) {
      throw new Error(`Transacción fallida on-chain: ${JSON.stringify(status.err)}`);
    }
    if (status?.confirmationStatus === "confirmed" || status?.confirmationStatus === "finalized") {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, CONFIRM_POLL_MS));
  }
  throw new Error("Tiempo de espera agotado confirmando la transacción en Solana.");
}

/** Firma con la wallet, envía la transacción y espera confirmación en el cluster antes de resolver. */
export async function sendInstruction(signer: TransactionSendingSigner, instruction: Instruction): Promise<string> {
  const rpc = createSolanaRpc(RPC_URL);
  const { value: latestBlockhash } = await rpc.getLatestBlockhash().send();
  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(signer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, m),
    (m) => appendTransactionMessageInstruction(instruction, m),
  );
  const signatureBytes = await signAndSendTransactionMessageWithSigners(message);
  const sig = getBase58Decoder().decode(signatureBytes);
  await waitForConfirmation(rpc, sig);
  return sig;
}
