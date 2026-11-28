import { NextRequest, NextResponse } from "next/server";

import { voiceReadSchema } from "@/lib/api/schemas";

const DEFAULT_ELEVENLABS_VOICE_ID = "EXAVITQu4vr4xnSDxMaL";
const ELEVENLABS_MODEL_ID = "eleven_multilingual_v2";

/**
 * Server-side TTS proxy to ElevenLabs so `ELEVENLABS_API_KEY` stays strictly off the client.
 * Disabled unless `NEXT_PUBLIC_ENABLE_VOICE === "true"`.
 */
export async function POST(request: NextRequest) {
  if (process.env.NEXT_PUBLIC_ENABLE_VOICE !== "true") {
    return NextResponse.json(
      { error: "Lectura por voz deshabilitada en este entorno" },
      { status: 503 },
    );
  }

  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: "Falta configurar ELEVENLABS_API_KEY en el servidor" },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido en la solicitud" }, { status: 400 });
  }

  const parsed = voiceReadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Payload inválido" },
      { status: 400 },
    );
  }

  const configuredVoiceId = process.env.ELEVENLABS_VOICE_ID?.trim() || DEFAULT_ELEVENLABS_VOICE_ID;
  const voiceId = parsed.data.voice_id ?? configuredVoiceId;

  try {
    const upstream = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`,
      {
        method: "POST",
        headers: {
          "xi-api-key": apiKey,
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
        },
        body: JSON.stringify({
          text: parsed.data.text,
          model_id: ELEVENLABS_MODEL_ID,
          voice_settings: {
            stability: 0.45,
            similarity_boost: 0.75,
          },
        }),
        signal: AbortSignal.timeout(10_000),
      },
    );

    if (!upstream.ok) {
      return NextResponse.json(
        { error: "Error al sintetizar audio con ElevenLabs" },
        { status: 502 },
      );
    }

    const audioBuffer = await upstream.arrayBuffer();
    return new NextResponse(audioBuffer, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "No se pudo conectar con ElevenLabs" },
      { status: 502 },
    );
  }
}
