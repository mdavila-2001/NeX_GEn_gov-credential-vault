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
  type TransactionSendingSigner,
} from "@solana/kit";
import { RPC_URL } from "./config";

/** Firma con la wallet y envía una transacción con una sola instrucción. Devuelve la firma base58. */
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
  return getBase58Decoder().decode(signatureBytes);
}
