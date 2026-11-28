import type { TransactionSendingSigner } from "@solana/kit";
import { buildVaultFragment, encryptFile, exportKeyB64u, generateKey, hashFile, toHex } from "@/lib/crypto";
import { getVaultApi } from "@/lib/api/client";
import { getCredentialRepository, VaultError } from "@/lib/solana";
import type { CredentialType } from "@/types/credential";

export type IssueStep = "hash" | "check" | "encrypt" | "upload" | "register";

export const STEP_LABELS: Record<IssueStep, string> = {
  hash: "Calculando huella SHA-256 del PDF",
  check: "Comprobando que no esté registrado",
  encrypt: "Cifrando el documento en tu navegador",
  upload: "Subiendo el archivo cifrado",
  register: "Registrando la huella en Solana (firma en tu wallet)",
};

export const STEP_ORDER: IssueStep[] = ["hash", "check", "encrypt", "upload", "register"];

export interface IssueResult {
  docHashHex: string;
  /** Fragmento sin `#`: `c=<hash>&k=<llave>`. La llave sólo existe aquí. */
  fragment: string;
  signature: string;
  credentialAddress: string;
}

export interface RunIssuanceInput {
  file: Blob;
  credentialType: CredentialType;
  signer: TransactionSendingSigner;
  onStep?: (step: IssueStep) => void;
}

/** Orquesta la emisión: hash → existe? → cifrar → subir → registrar on-chain. */
export async function runIssuance({ file, credentialType, signer, onStep }: RunIssuanceInput): Promise<IssueResult> {
  const repo = getCredentialRepository();

  onStep?.("hash");
  const docHash = await hashFile(file);
  const docHashHex = toHex(docHash);

  onStep?.("check");
  if (await repo.getCredential(docHash)) {
    throw new VaultError("AlreadyIssued", "Este documento ya fue registrado");
  }

  onStep?.("encrypt");
  const key = await generateKey();
  const enc = await encryptFile(key, file);

  onStep?.("upload");
  const { encrypted_uri } = await getVaultApi().uploadEncrypted(docHashHex, enc);

  onStep?.("register");
  const tx = await repo.issueCredential({ signer, docHash, credentialType, encryptedUri: encrypted_uri });

  const fragment = buildVaultFragment({ docHashHex, keyB64u: await exportKeyB64u(key) });
  return { docHashHex, fragment, signature: tx.signature, credentialAddress: tx.credentialAddress };
}

const VAULT_MESSAGES: Partial<Record<string, string>> = {
  IssuerInactive: "La institución está suspendida y no puede emitir credenciales.",
  IssuerNotRegistered: "Esta wallet no corresponde a una institución registrada.",
  AlreadyIssued: "Este documento ya está registrado: no se puede registrar dos veces.",
  UriTooLong: "La referencia del archivo cifrado supera el máximo permitido (128 bytes).",
  Unauthorized: "Esta wallet no tiene autorización para emitir.",
  NotImplemented: "Esta función aún no está disponible.",
};

/** Mensaje en español para cualquier error del flujo. */
export function describeIssueError(err: unknown): string {
  if (err instanceof VaultError) return VAULT_MESSAGES[err.code] ?? `Error del programa (${err.code}).`;
  const msg = err instanceof Error ? err.message : "";
  if (/reject|denied|cancel/i.test(msg)) return "Cancelaste la firma en la wallet. No se registró nada.";
  if (/ya existe|conflict|409/i.test(msg)) {
    return "Ya existe un archivo cifrado para este documento en el servidor (409).";
  }
  if (/TODO/.test(msg)) return "El módulo de cifrado aún no está disponible en esta rama.";
  return "No se pudo completar la emisión. Inténtalo de nuevo.";
}
