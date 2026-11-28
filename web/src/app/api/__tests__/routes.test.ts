import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { storageUploadMock, storageDownloadMock, mockFrom, storageMap, logsStore } = vi.hoisted(() => {
  const storageMap = new Map<string, Uint8Array>();
  const issuersSeed = [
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

function makeValidEncBlob(): Blob {
  const bytes = new Uint8Array(40);
  bytes[0] = 0x01; // Version 1 header
  return new Blob([bytes], { type: "application/octet-stream" });
}

describe("GovTech API Routes (Zod + Supabase)", () => {
  beforeEach(() => {
    storageMap.clear();
    logsStore.length = 0;
    vi.clearAllMocks();
  });

  it("POST /api/credentials/upload returns 201 for valid .enc blob and 400 for invalid payloads", async () => {
    const form = new FormData();
    form.append("doc_hash_hex", VALID_HASH);
    form.append("file", makeValidEncBlob(), `${VALID_HASH}.enc`);

    const res = await uploadPost(
      new NextRequest("http://localhost:3000/api/credentials/upload", { method: "POST", body: form }),
    );
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ encrypted_uri: `credentials/${VALID_HASH}.enc` });

    // Invalid uppercase hash -> 400
    const badForm = new FormData();
    badForm.append("doc_hash_hex", "A".repeat(64));
    badForm.append("file", makeValidEncBlob(), "bad.enc");
    const badRes = await uploadPost(
      new NextRequest("http://localhost:3000/api/credentials/upload", { method: "POST", body: badForm }),
    );
    expect(badRes.status).toBe(400);

    // Invalid .enc version header -> 400
    const badBlobForm = new FormData();
    badBlobForm.append("doc_hash_hex", VALID_HASH);
    badBlobForm.append("file", new Blob([new Uint8Array(40)]), "badver.enc");
    const badBlobRes = await uploadPost(
      new NextRequest("http://localhost:3000/api/credentials/upload", { method: "POST", body: badBlobForm }),
    );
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
