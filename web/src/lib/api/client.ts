/**
 * Cliente de la Capa 3 (Next.js API Routes + Supabase, dueño: Fernando).
 * Contrato: docs/contrato-onchain.md §2. En modo mock no hace red.
 *
 * ⚠️ Archivo de contrato compartido entre sesiones: no modificar sin coordinar.
 */
import type { IssuerProfile, VerificationResult } from "@/types/credential";
import { USE_MOCKS } from "../solana/config";
import { getBlob, putBlob, readJson, writeJson } from "../mock-store";
import type { UploadAuth } from "./uploadAuth";

export interface VerificationLogInput {
  doc_hash_hex: string;
  credential_type: string | null;
  verification_result: VerificationResult;
}

export interface VaultApi {
  /** `auth` es obligatorio contra la API real (firma de la wallet emisora); el mock lo ignora. */
  uploadEncrypted(docHashHex: string, enc: Uint8Array, auth?: UploadAuth): Promise<{ encrypted_uri: string }>;
  downloadEncrypted(docHashHex: string): Promise<Uint8Array>;
  logVerification(input: VerificationLogInput): Promise<void>;
  getIssuerProfile(walletAddress: string): Promise<IssuerProfile | null>;
  listIssuers(): Promise<IssuerProfile[]>;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function ensureOk(res: Response): Promise<Response> {
  if (!res.ok) throw new ApiError(res.status, `${res.status} ${res.statusText}`);
  return res;
}

export function createHttpApi(baseUrl = ""): VaultApi {
  return {
    async uploadEncrypted(docHashHex, enc, auth) {
      const form = new FormData();
      form.append("file", new Blob([enc as BlobPart], { type: "application/octet-stream" }), `${docHashHex}.enc`);
      form.append("doc_hash_hex", docHashHex);
      if (auth) {
        form.append("wallet", auth.wallet);
        form.append("issued_at", String(auth.issuedAt));
        form.append("signature", auth.signature);
      }
      const res = await ensureOk(await fetch(`${baseUrl}/api/credentials/upload`, { method: "POST", body: form }));
      return (await res.json()) as { encrypted_uri: string };
    },
    async downloadEncrypted(docHashHex) {
      const res = await ensureOk(await fetch(`${baseUrl}/api/credentials/${docHashHex}/file`));
      return new Uint8Array(await res.arrayBuffer());
    },
    async logVerification(input) {
      await ensureOk(
        await fetch(`${baseUrl}/api/verification-logs`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(input),
        }),
      );
    },
    async getIssuerProfile(walletAddress) {
      const res = await fetch(`${baseUrl}/api/issuers/${walletAddress}`);
      if (res.status === 404) return null;
      return (await ensureOk(res).then((r) => r.json())) as IssuerProfile;
    },
    async listIssuers() {
      const res = await ensureOk(await fetch(`${baseUrl}/api/issuers`));
      return (await res.json()) as IssuerProfile[];
    },
  };
}

export function createMockApi(): VaultApi {
  return {
    async uploadEncrypted(docHashHex, enc) {
      await putBlob(docHashHex, enc);
      return { encrypted_uri: `credentials/${docHashHex}.enc` };
    },
    async downloadEncrypted(docHashHex) {
      const blob = await getBlob(docHashHex);
      if (!blob) throw new ApiError(404, "Archivo cifrado no encontrado (mock)");
      return blob;
    },
    async logVerification(input) {
      const logs = readJson<(VerificationLogInput & { verified_at: string })[]>("verification_logs", []);
      logs.push({ ...input, verified_at: new Date().toISOString() });
      writeJson("verification_logs", logs.slice(-200));
    },
    async getIssuerProfile(walletAddress) {
      return {
        wallet_address: walletAddress,
        legal_name: "Institución Demo (mock)",
        institution_category: "University",
        is_verified: true,
      };
    },
    async listIssuers() {
      return [];
    },
  };
}

let instance: VaultApi | null = null;

export function getVaultApi(): VaultApi {
  instance ??= USE_MOCKS ? createMockApi() : createHttpApi();
  return instance;
}
