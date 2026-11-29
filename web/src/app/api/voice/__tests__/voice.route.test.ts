import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { voiceRateLimiter } from "@/app/api/voice/read/limiter";
import { POST } from "@/app/api/voice/read/route";

const voiceRequest = (body: unknown, ip = "203.0.113.7") =>
  new NextRequest("http://localhost:3000/api/voice/read", {
    method: "POST",
    headers: { "x-forwarded-for": `${ip}, 10.0.0.1` },
    body: JSON.stringify(body),
  });

describe("POST /api/voice/read", () => {
  const originalEnv = { ...process.env };
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
    voiceRateLimiter.reset();
    process.env.NEXT_PUBLIC_ENABLE_VOICE = "true";
    process.env.ELEVENLABS_API_KEY = "sk_test_secret";
    process.env.ELEVENLABS_VOICE_ID = "EXAVITQu4vr4xnSDxMaL";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    process.env = { ...originalEnv };
  });

  it("Given un voice_id fuera de la allowlist, When se solicita, Then responde 400 sin consumir ElevenLabs", async () => {
    const res = await POST(voiceRequest({ text: "Documento válido.", voice_id: "AttackerVoice123456" }));
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("Given el voice_id configurado, When se solicita, Then se acepta", async () => {
    fetchMock.mockResolvedValueOnce(new Response(new Uint8Array([1]), { status: 200 }));
    const res = await POST(voiceRequest({ text: "Documento válido.", voice_id: "EXAVITQu4vr4xnSDxMaL" }));
    expect(res.status).toBe(200);
  });

  it("Given más de 5 solicitudes por minuto desde la misma IP, When se excede, Then responde 429 con Retry-After", async () => {
    fetchMock.mockImplementation(async () => new Response(new Uint8Array([1]), { status: 200 }));
    for (let i = 0; i < 5; i++) expect((await POST(voiceRequest({ text: "Hola" }))).status).toBe(200);

    const limited = await POST(voiceRequest({ text: "Hola" }));
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(fetchMock).toHaveBeenCalledTimes(5);

    expect((await POST(voiceRequest({ text: "Hola" }, "198.51.100.2"))).status).toBe(200);
  });

  it("Given un fallo upstream, When se registra en servidor, Then el log no contiene la API key", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    fetchMock.mockRejectedValueOnce(new Error("The operation was aborted due to timeout"));

    const res = await POST(voiceRequest({ text: "Documento revocado." }));

    expect(res.status).toBe(502);
    expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining("[api:voice]"));
    expect(JSON.stringify(consoleSpy.mock.calls)).not.toContain("sk_test_secret");
  });

  it("retorna 503 cuando la feature flag está deshabilitada", async () => {
    process.env.NEXT_PUBLIC_ENABLE_VOICE = "false";
    const req = new NextRequest("http://localhost:3000/api/voice/read", {
      method: "POST",
      body: JSON.stringify({ text: "Credencial verificada correctamente." }),
    });

    const res = await POST(req);
    expect(res.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("retorna 503 cuando falta ELEVENLABS_API_KEY en el servidor", async () => {
    delete process.env.ELEVENLABS_API_KEY;
    const req = new NextRequest("http://localhost:3000/api/voice/read", {
      method: "POST",
      body: JSON.stringify({ text: "Credencial verificada." }),
    });

    const res = await POST(req);
    expect(res.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rechaza texto vacío o demasiado largo con 400", async () => {
    const reqEmpty = new NextRequest("http://localhost:3000/api/voice/read", {
      method: "POST",
      body: JSON.stringify({ text: "   " }),
    });
    expect((await POST(reqEmpty)).status).toBe(400);

    const reqLong = new NextRequest("http://localhost:3000/api/voice/read", {
      method: "POST",
      body: JSON.stringify({ text: "a".repeat(601) }),
    });
    expect((await POST(reqLong)).status).toBe(400);
  });

  it("reenvía el TTS con xi-api-key solo en servidor y devuelve audio/mpeg", async () => {
    const mp3Stub = new Uint8Array([0x49, 0x44, 0x33, 0x04]);
    fetchMock.mockResolvedValueOnce(
      new Response(mp3Stub, {
        status: 200,
        headers: { "Content-Type": "audio/mpeg" },
      }),
    );

    const req = new NextRequest("http://localhost:3000/api/voice/read", {
      method: "POST",
      body: JSON.stringify({ text: "Diploma auténtico emitido por MinEdu Bolivia." }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("audio/mpeg");

    const audio = new Uint8Array(await res.arrayBuffer());
    expect(audio).toEqual(mp3Stub);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toContain("/v1/text-to-speech/EXAVITQu4vr4xnSDxMaL");
    expect((init?.headers as Record<string, string>)["xi-api-key"]).toBe("sk_test_secret");
  });

  it("devuelve 502 si ElevenLabs falla", async () => {
    fetchMock.mockResolvedValueOnce(new Response("Upstream error", { status: 401 }));

    const req = new NextRequest("http://localhost:3000/api/voice/read", {
      method: "POST",
      body: JSON.stringify({ text: "Documento revocado." }),
    });

    const res = await POST(req);
    expect(res.status).toBe(502);
  });
});
