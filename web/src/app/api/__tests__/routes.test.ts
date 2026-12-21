import { generateKeyPair, getAddressFromPublicKey, getBase58Decoder, signBytes } from "@solana/kit";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { verificationLogRateLimiter } from "@/app/api/verification-logs/limiter";
import { MAX_ENCRYPTED_BLOB_BYTES } from "@/lib/api/schemas";
import { buildUploadAuthMessage } from "@/lib/api/uploadAuth";
import type { ServerVerdict } from "@/lib/api/verificationVerdict";

const { storageUploadMock, storageDownloadMock, mockFrom, storageMap, logsStore, issuersSeed } = vi.hoisted(() => {
  const storageMap = new Map<string, Uint8Array>();
  const issuersSeed: { wallet_address: string; legal_name: string; institution_category: string; is_verified: boolean }[] = [
    {
      wallet_address: "J1yL8oK4gejBQquTzmLDr1htsoW7dFnqn6eFhDB2x5hV",
      legal_name: "Ministerio de Educación - Bolivia (Demo)",
      institution_category: "MinEdu",
      is_verified: true,
    },
  ];
  const logsStore: Record<string, unknown>[] = [];

  const storageUploadMock = vi.fn(async (path: string, bytes: Uint8Array) => {
    if (storageMap.has(path)) {
      return { data: null, error: { message: "The resource already exists" } };
    }
    storageMap.set(path, bytes);
    return { data: { path }, error: null };
  });

  const storageDownloadMock = vi.fn(async (path: string) => {
    const found = storageMap.get(path);
    if (!found) return { data: null, error: { message: "Object not found" } };
    return { data: new Blob([found as BlobPart]), error: null };
  });

  const mockFrom = vi.fn((table: string) => {
    if (table === "verification_logs") {
      return {
        insert: (row: Record<string, unknown>) => ({
          select: () => ({
            single: async () => {
              const saved = { id: "log-1", verified_at: "2026-11-28T15:00:00Z", ...row };
              logsStore.push(saved);
              return { data: saved, error: null };
            },
          }),
        }),
        select: () => ({
          order: () => ({
            limit: () => ({
              eq: (_col: string, val: string) =>
                Promise.resolve({
                  data: logsStore.filter((l) => l.doc_hash_hex === val),
                  error: null,
                }),
              then: (resolve: (v: unknown) => void) => resolve({ data: logsStore, error: null }),
            }),
          }),
        }),
      };
    }

    if (table === "issuers") {
      return {
        select: () => ({
          order: async () => ({ data: issuersSeed, error: null }),
          eq: (_col: string, wallet: string) => ({
            maybeSingle: async () => ({
              data: issuersSeed.find((i) => i.wallet_address === wallet) ?? null,
              error: null,
            }),
          }),
        }),
      };
    }

    throw new Error(`Unexpected table: ${table}`);
  });

  return { storageUploadMock, storageDownloadMock, mockFrom, storageMap, issuersSeed, logsStore };
});

vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return {
    ...actual,
    connection: vi.fn(async () => {}),
  };
});

vi.mock("@/lib/solana/config", () => ({
  PROGRAM_ID: "3Z5F3GtxhGVSNFvPJyWisd1aqYoLDaUBTtjKKsMqh4ko",
  RPC_URL: "https://api.devnet.solana.com",
  USE_MOCKS: true,
}));

const { computeVerdictMock } = vi.hoisted(() => ({
  computeVerdictMock: vi.fn<(docHashHex: string) => Promise<ServerVerdict>>(),
}));

vi.mock("@/app/api/verification-logs/verdict", () => ({
  computeServerVerdict: (docHashHex: string) => computeVerdictMock(docHashHex),
}));

vi.mock("@/lib/supabase/server", () => ({
  CREDENTIALS_BUCKET: "credentials",
  getSupabaseAdmin: () => ({
    from: mockFrom,
    storage: {
      from: () => ({
        upload: storageUploadMock,
        download: storageDownloadMock,
      }),
    },
  }),
}));

import { POST as uploadPost } from "@/app/api/credentials/upload/route";
import { GET as fileGet } from "@/app/api/credentials/[doc_hash_hex]/file/route";
import { GET as logsGet, POST as logsPost } from "@/app/api/verification-logs/route";
import { GET as issuersGet } from "@/app/api/issuers/route";
import { GET as issuerByWalletGet } from "@/app/api/issuers/[wallet_address]/route";

const VALID_HASH = "a".repeat(64);
const VALID_WALLET = "J1yL8oK4gejBQquTzmLDr1htsoW7dFnqn6eFhDB2x5hV";

function makeValidEncBlob(size = 40): Blob {
  const bytes = new Uint8Array(size);
  bytes[0] = 0x01; // Version 1 header
  return new Blob([bytes], { type: "application/octet-stream" });
}

interface TestIssuer {
  wallet: string;
  sign(docHashHex: string, issuedAt: number): Promise<string>;
}

async function createIssuer(verified: boolean | null): Promise<TestIssuer> {
  const keyPair = await generateKeyPair();
  const wallet = await getAddressFromPublicKey(keyPair.publicKey);
  if (verified !== null) {
    issuersSeed.push({ wallet_address: wallet, legal_name: "Emisor test", institution_category: "University", is_verified: verified });
  }
  return {
    wallet,
    async sign(docHashHex, issuedAt) {
      const sig = await signBytes(keyPair.privateKey, buildUploadAuthMessage(docHashHex, wallet, issuedAt));
      return getBase58Decoder().decode(sig);
    },
  };
}

const nowSecs = () => Math.floor(Date.now() / 1000);

async function uploadForm(opts: {
  issuer?: TestIssuer;
  docHashHex?: string;
  signedHashHex?: string;
  issuedAt?: number;
  file?: Blob;
}): Promise<FormData> {
  const docHashHex = opts.docHashHex ?? VALID_HASH;
  const form = new FormData();
  form.append("doc_hash_hex", docHashHex);
  form.append("file", opts.file ?? makeValidEncBlob(), `${docHashHex}.enc`);
  if (opts.issuer) {
    const issuedAt = opts.issuedAt ?? nowSecs();
    form.append("wallet", opts.issuer.wallet);
    form.append("issued_at", String(issuedAt));
    form.append("signature", await opts.issuer.sign(opts.signedHashHex ?? docHashHex, issuedAt));
  }
  return form;
}

const postUpload = (body: FormData, headers?: HeadersInit) =>
  uploadPost(new NextRequest("http://localhost:3000/api/credentials/upload", { method: "POST", body, headers }));

describe("GovTech API Routes (Zod + Supabase)", () => {
  const seedLength = issuersSeed.length;

  beforeEach(() => {
    storageMap.clear();
    logsStore.length = 0;
    issuersSeed.length = seedLength;
    vi.clearAllMocks();
  });

  it("POST /api/credentials/upload returns 201 for a signed .enc from a verified issuer and 400 for invalid payloads", async () => {
    const issuer = await createIssuer(true);

    const res = await postUpload(await uploadForm({ issuer }));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ encrypted_uri: `credentials/${VALID_HASH}.enc` });

    // Invalid uppercase hash -> 400
    const badRes = await postUpload(await uploadForm({ issuer, docHashHex: "A".repeat(64) }));
    expect(badRes.status).toBe(400);

    // Invalid .enc version header -> 400
    const badBlobRes = await postUpload(await uploadForm({ issuer, file: new Blob([new Uint8Array(40)]) }));
    expect(badBlobRes.status).toBe(400);
  });

  it("GET /api/credentials/[doc_hash_hex]/file returns 200 when present, 404 when missing, and 400 on bad hash", async () => {
    const bytes = new Uint8Array(40);
    bytes[0] = 0x01;
    storageMap.set(`${VALID_HASH}.enc`, bytes);

    const okRes = await fileGet(new NextRequest(`http://localhost:3000/api/credentials/${VALID_HASH}/file`), {
      params: Promise.resolve({ doc_hash_hex: VALID_HASH }),
    });
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("Content-Type")).toBe("application/octet-stream");
    expect(okRes.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(new Uint8Array(await okRes.arrayBuffer())).toEqual(bytes);

    const missingRes = await fileGet(new NextRequest(`http://localhost:3000/api/credentials/${"b".repeat(64)}/file`), {
      params: Promise.resolve({ doc_hash_hex: "b".repeat(64) }),
    });
    expect(missingRes.status).toBe(404);

    const invalidRes = await fileGet(new NextRequest("http://localhost:3000/api/credentials/not-hex/file"), {
      params: Promise.resolve({ doc_hash_hex: "not-hex" }),
    });
    expect(invalidRes.status).toBe(400);
  });

  it("POST & GET /api/verification-logs validates with Zod (201, 400, 200)", async () => {
    verificationLogRateLimiter.reset();
    computeVerdictMock
      .mockResolvedValueOnce({ result: "VALID", credentialType: "AcademicDegree" })
      .mockResolvedValueOnce({ result: "REVOKED", credentialType: "BaccalaureateDiploma" });
    const createRes = await logsPost(
      new NextRequest("http://localhost:3000/api/verification-logs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          doc_hash_hex: VALID_HASH,
          credential_type: "AcademicDegree",
          verification_result: "VALID",
        }),
      }),
    );
    expect(createRes.status).toBe(201);

    const spanishLabelRes = await logsPost(
      new NextRequest("http://localhost:3000/api/verification-logs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          doc_hash_hex: VALID_HASH,
          credential_type: "Diploma de bachiller",
          verification_result: "REVOKED",
        }),
      }),
    );
    expect(spanishLabelRes.status).toBe(201);
    const savedSpanish = (await spanishLabelRes.json()) as Record<string, unknown>;
    expect(savedSpanish.credential_type).toBe("BaccalaureateDiploma");

    const badRes = await logsPost(
      new NextRequest("http://localhost:3000/api/verification-logs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          doc_hash_hex: "bad",
          credential_type: "AcademicDegree",
          verification_result: "UNKNOWN",
        }),
      }),
    );
    expect(badRes.status).toBe(400);

    const listRes = await logsGet(
      new NextRequest(`http://localhost:3000/api/verification-logs?doc_hash_hex=${VALID_HASH}`),
    );
    expect(listRes.status).toBe(200);
    const items = (await listRes.json()) as Record<string, unknown>[];
    expect(items.length).toBe(2);
    expect(items[0].verification_result).toBe("VALID");
  });

  it("GET /api/issuers & /api/issuers/[wallet_address] return 200, 404 and 400", async () => {
    const listRes = await issuersGet();
    expect(listRes.status).toBe(200);
    const list = (await listRes.json()) as { wallet_address: string }[];
    expect(list[0].wallet_address).toBe(VALID_WALLET);

    const okRes = await issuerByWalletGet(new NextRequest(`http://localhost:3000/api/issuers/${VALID_WALLET}`), {
      params: Promise.resolve({ wallet_address: VALID_WALLET }),
    });
    expect(okRes.status).toBe(200);

    const notFoundRes = await issuerByWalletGet(
      new NextRequest("http://localhost:3000/api/issuers/11111111111111111111111111111111"),
      { params: Promise.resolve({ wallet_address: "11111111111111111111111111111111" }) },
    );
    expect(notFoundRes.status).toBe(404);

    const badWalletRes = await issuerByWalletGet(new NextRequest("http://localhost:3000/api/issuers/bad!"), {
      params: Promise.resolve({ wallet_address: "bad!" }),
    });
    expect(badWalletRes.status).toBe(400);
  });
});

describe("POST /api/credentials/upload: autorización y cuotas (A-02 / A-03)", () => {
  const seedLength = issuersSeed.length;

  beforeEach(() => {
    storageMap.clear();
    issuersSeed.length = seedLength;
    vi.clearAllMocks();
  });

  afterEach(() => vi.restoreAllMocks());

  it("Given una subida sin firma, When se envía, Then responde 401 y no toca Storage", async () => {
    const res = await postUpload(await uploadForm({}));
    expect(res.status).toBe(401);
    expect(storageUploadMock).not.toHaveBeenCalled();
  });

  it("Given una firma emitida para otro doc_hash, When se reutiliza, Then responde 401", async () => {
    const issuer = await createIssuer(true);
    const res = await postUpload(await uploadForm({ issuer, signedHashHex: "b".repeat(64) }));
    expect(res.status).toBe(401);
    expect(storageUploadMock).not.toHaveBeenCalled();
  });

  it("Given una firma fuera de la ventana anti-replay, When se envía, Then responde 401", async () => {
    const issuer = await createIssuer(true);
    const res = await postUpload(await uploadForm({ issuer, issuedAt: nowSecs() - 3600 }));
    expect(res.status).toBe(401);
  });

  it("Given una firma válida de una wallet no verificada o desconocida, When se envía, Then responde 403", async () => {
    for (const verified of [false, null]) {
      const issuer = await createIssuer(verified);
      const res = await postUpload(await uploadForm({ issuer }));
      expect(res.status).toBe(403);
    }
    expect(storageUploadMock).not.toHaveBeenCalled();
  });

  it("Given un .enc mayor a 4 MiB (límite de Netlify), When se envía, Then responde 413", async () => {
    const issuer = await createIssuer(true);
    const res = await postUpload(await uploadForm({ issuer, file: makeValidEncBlob(MAX_ENCRYPTED_BLOB_BYTES + 1) }));
    expect(res.status).toBe(413);
    expect(storageUploadMock).not.toHaveBeenCalled();
  });

  it("Given un Content-Length declarado sobredimensionado, When se envía, Then responde 413 antes de parsear", async () => {
    const form = await uploadForm({});
    const res = await postUpload(form, { "content-length": String(MAX_ENCRYPTED_BLOB_BYTES * 2) });
    expect(res.status).toBe(413);
  });

  it("Given un fallo interno de Storage, When se sube, Then el cliente recibe un mensaje genérico y el servidor lo registra", async () => {
    const issuer = await createIssuer(true);
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    storageUploadMock.mockResolvedValueOnce({ data: null, error: { message: "pg: relation storage.objects secret detail" } });

    const res = await postUpload(await uploadForm({ issuer }));

    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secret detail");
    expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining("[api:upload]"));
  });
});

describe("POST /api/verification-logs: integridad de la auditoría (M-03)", () => {
  const postLog = (body: unknown, ip = "203.0.113.9") =>
    logsPost(
      new NextRequest("http://localhost:3000/api/verification-logs", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": ip },
        body: JSON.stringify(body),
      }),
    );
  const claim = (verification_result: string, credential_type: string | null = "AcademicDegree") => ({
    doc_hash_hex: VALID_HASH,
    credential_type,
    verification_result,
  });

  beforeEach(() => {
    logsStore.length = 0;
    verificationLogRateLimiter.reset();
    vi.clearAllMocks();
  });

  afterEach(() => vi.restoreAllMocks());

  it("Given un cliente que declara VALID para una huella inexistente, When se registra, Then 409 y no se guarda", async () => {
    computeVerdictMock.mockResolvedValueOnce({ result: "TAMPERED", credentialType: null });
    const res = await postLog(claim("VALID"));
    expect(res.status).toBe(409);
    expect(logsStore).toHaveLength(0);
  });

  it("Given un tipo de credencial falseado, When el resultado coincide, Then se guarda el tipo leído on-chain", async () => {
    computeVerdictMock.mockResolvedValueOnce({ result: "VALID", credentialType: "SegipCertificate" });
    const res = await postLog(claim("VALID", "PropertyTitle"));
    expect(res.status).toBe(201);
    expect(logsStore[0]).toMatchObject({ credential_type: "SegipCertificate", verification_result: "VALID" });
    expect(computeVerdictMock).toHaveBeenCalledWith(VALID_HASH);
  });

  it("Given una credencial de un emisor no verificado, When se registra, Then 422 y no se guarda", async () => {
    computeVerdictMock.mockResolvedValueOnce({ result: "UNVERIFIED_ISSUER" });
    const res = await postLog(claim("VALID"));
    expect(res.status).toBe(422);
    expect(logsStore).toHaveLength(0);
  });

  it("Given que Solana no responde, When se registra, Then 503 genérico, log en servidor y nada guardado", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    computeVerdictMock.mockRejectedValueOnce(new Error("fetch failed: api.devnet.solana.com"));
    const res = await postLog(claim("TAMPERED", null));
    expect(res.status).toBe(503);
    expect(JSON.stringify(await res.json())).not.toContain("devnet");
    expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining("[api:verification-logs]"));
    expect(logsStore).toHaveLength(0);
  });

  it("Given más de 30 registros por minuto desde una IP, When se excede, Then 429 sin consultar la cadena", async () => {
    computeVerdictMock.mockResolvedValue({ result: "TAMPERED", credentialType: null });
    for (let i = 0; i < 30; i++) expect((await postLog(claim("TAMPERED", null))).status).toBe(201);

    const limited = await postLog(claim("TAMPERED", null));
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Retry-After")).toBeTruthy();
    expect(computeVerdictMock).toHaveBeenCalledTimes(30);

    expect((await postLog(claim("TAMPERED", null), "198.51.100.3")).status).toBe(201);
  });
});
