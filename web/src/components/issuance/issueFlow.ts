import type { TransactionSendingSigner } from "@solana/kit";
import { buildVaultFragment, encryptFile, exportKeyB64u, generateKey, hashFile, toHex } from "@/lib/crypto";
import { ApiError, getVaultApi, type VaultApi } from "@/lib/api/client";
import { createUploadAuth, type SignMessageFn } from "@/lib/api/uploadAuth";
import {
  getCredentialRepository,
  TransactionPendingError,
  VaultError,
  type CredentialRepository,
  type TxResult,
} from "@/lib/solana";
import type { CredentialType } from "@/types/credential";

export type IssueStep = "hash" | "check" | "encrypt" | "upload" | "register";

export const STEP_LABELS: Record<IssueStep, string> = {
  hash: "Calculando huella SHA-256 del PDF",
  check: "Comprobando que no esté registrado",
  encrypt: "Cifrando el documento en tu navegador",
  upload: "Firmando y subiendo el archivo cifrado",
  register: "Registrando la huella en Solana (firma en tu wallet)",
};

export const STEP_ORDER: IssueStep[] = ["hash", "check", "encrypt", "upload", "register"];

export interface IssueResult {
  docHashHex: string;
  /** Fragmento sin `#`: `c=<hash>&k=<llave>`. La llave sólo existe aquí. */
  fragment: string;
  /** Firma de la transacción; null si la wallet no la devolvió aunque la credencial quedó anclada. */
  signature: string | null;
  credentialAddress: string | null;
  /** false: la tx se envió pero aún no se confirmó en el plazo; el enlace debe conservarse igualmente. */
  confirmed: boolean;
}

export interface RunIssuanceInput {
  file: Blob;
  credentialType: CredentialType;
  signer: TransactionSendingSigner;
  /** Firma de mensajes de la wallet: autoriza la subida ante la API real. */
  signMessage?: SignMessageFn | null;
  onStep?: (step: IssueStep) => void;
  repo?: CredentialRepository;
  api?: VaultApi;
}

type Registration = Pick<IssueResult, "signature" | "credentialAddress" | "confirmed">;

const confirmedTx = (tx: TxResult): Registration => ({
  signature: tx.signature,
  credentialAddress: tx.credentialAddress,
  confirmed: true,
});

/**
 * Registra on-chain sin perder la llave cuando el resultado es incierto (A-04):
 * - Confirmación agotada → resultado pendiente con la firma (la tx puede aterrizar después).
 * - Otro error → si la PDA ya existe con este emisor, la emisión sí ocurrió.
 */
async function registerOnChain(
  repo: CredentialRepository,
  params: Parameters<CredentialRepository["issueCredential"]>[0],
): Promise<Registration> {
  try {
    return confirmedTx(await repo.issueCredential(params));
  } catch (err) {
    if (err instanceof TransactionPendingError) {
      return { signature: err.signature, credentialAddress: null, confirmed: false };
    }
    const landed = await repo.getCredential(params.docHash).catch(() => null);
    if (landed?.account.issuer !== params.signer.address) throw err;
    return { signature: null, credentialAddress: landed.address, confirmed: true };
  }
}

/** Orquesta la emisión: hash → existe? → cifrar → firmar y subir → registrar on-chain. */
export async function runIssuance(input: RunIssuanceInput): Promise<IssueResult> {
  const { file, credentialType, signer, signMessage, onStep } = input;
  const repo = input.repo ?? getCredentialRepository();
  const api = input.api ?? getVaultApi();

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
  // El enlace existe antes de firmar en Solana: si la tx aterriza tarde, la llave no se pierde.
  const fragment = buildVaultFragment({ docHashHex, keyB64u: await exportKeyB64u(key) });

  onStep?.("upload");
  const auth = signMessage ? await createUploadAuth(docHashHex, signer.address, signMessage) : undefined;
  const { encrypted_uri } = await api.uploadEncrypted(docHashHex, enc, auth);

  onStep?.("register");
  const registration = await registerOnChain(repo, { signer, docHash, credentialType, encryptedUri: encrypted_uri });
  return { docHashHex, fragment, ...registration };
}

const VAULT_MESSAGES: Partial<Record<string, string>> = {
  IssuerInactive: "La institución está suspendida y no puede emitir credenciales.",
  IssuerNotRegistered: "Esta wallet no corresponde a una institución registrada.",
  AlreadyIssued: "Este documento ya está registrado: no se puede registrar dos veces.",
  UriTooLong: "La referencia del archivo cifrado supera el máximo permitido (128 bytes).",
  Unauthorized: "Esta wallet no tiene autorización para emitir.",
  IssuerNotApproved: "El administrador del programa aún no aprobó a esta institución para emitir credenciales.",
};

const API_MESSAGES: Partial<Record<number, string>> = {
  401: "La wallet no firmó la autorización de subida (o la firma expiró). Inténtalo de nuevo.",
  403: "Esta wallet no figura en el registro oficial de instituciones emisoras verificadas.",
  409: "Ya existe un archivo cifrado para este documento en el servidor (409).",
  413: "El archivo cifrado supera el máximo permitido de 4 MB.",
};

/** Mensaje en español para cualquier error del flujo. */
export function describeIssueError(err: unknown): string {
  if (err instanceof VaultError) return VAULT_MESSAGES[err.code] ?? `Error del programa (${err.code}).`;
  if (err instanceof ApiError) return API_MESSAGES[err.status] ?? "El servidor rechazó la subida del archivo cifrado.";
  const msg = err instanceof Error ? err.message : "";
  if (/reject|denied|cancel/i.test(msg)) return "Cancelaste la firma en la wallet. No se registró nada.";
  return "No se pudo completar la emisión. Inténtalo de nuevo.";
}
