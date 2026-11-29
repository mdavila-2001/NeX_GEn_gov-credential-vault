import { NextRequest, NextResponse } from "next/server";

import { clientIp, serverError } from "@/lib/api/http";
import { createVoiceReadSchema, voiceIdSchema } from "@/lib/api/schemas";
import { voiceRateLimiter } from "./limiter";

const DEFAULT_ELEVENLABS_VOICE_ID = "EXAVITQu4vr4xnSDxMaL";
const ELEVENLABS_MODEL_ID = "eleven_multilingual_v2";
const UPSTREAM_TIMEOUT_MS = 10_000;

const fail = (error: string, status: number, headers?: HeadersInit) =>
  NextResponse.json({ error }, { status, headers });

/** Voz configurada en el servidor; un valor mal formado en el entorno cae al default documentado. */
function configuredVoiceId(): string {
  const parsed = voiceIdSchema.safeParse(process.env.ELEVENLABS_VOICE_ID?.trim());
  return parsed.success ? parsed.data : DEFAULT_ELEVENLABS_VOICE_ID;
}

async function readJson(request: NextRequest): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

async function synthesize(apiKey: string, voiceId: string, text: string): Promise<Response> {
  return fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`, {
    method: "POST",
    headers: { "xi-api-key": apiKey, "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: JSON.stringify({
      text,
      model_id: ELEVENLABS_MODEL_ID,
      voice_settings: { stability: 0.45, similarity_boost: 0.75 },
    }),
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });
}

/**
 * Server-side TTS proxy to ElevenLabs so `ELEVENLABS_API_KEY` stays strictly off the client.
 * Disabled unless `NEXT_PUBLIC_ENABLE_VOICE === "true"`.
 */
export async function POST(request: NextRequest) {
  if (process.env.NEXT_PUBLIC_ENABLE_VOICE !== "true") {
    return fail("Lectura por voz deshabilitada en este entorno", 503);
  }
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  if (!apiKey) return fail("Falta configurar ELEVENLABS_API_KEY en el servidor", 503);

  const rate = voiceRateLimiter.check(clientIp(request.headers));
  if (!rate.allowed) {
    return fail("Demasiadas solicitudes de lectura por voz", 429, { "Retry-After": String(rate.retryAfterSecs) });
  }

  const body = await readJson(request);
  if (body === undefined) return fail("JSON inválido en la solicitud", 400);

  const defaultVoice = configuredVoiceId();
  const parsed = createVoiceReadSchema([defaultVoice]).safeParse(body);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Payload inválido", 400);

  try {
    const upstream = await synthesize(apiKey, parsed.data.voice_id ?? defaultVoice, parsed.data.text);
    if (!upstream.ok) {
      return serverError("voice", new Error(`ElevenLabs respondió ${upstream.status}`), "Error al sintetizar audio con ElevenLabs", 502);
    }
    return new NextResponse(await upstream.arrayBuffer(), {
      status: 200,
      headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" },
    });
  } catch (err) {
    return serverError("voice", err, "No se pudo conectar con ElevenLabs", 502);
  }
}
