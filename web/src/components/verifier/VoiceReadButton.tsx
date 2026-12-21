"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SquareStopIcon, VolumeIcon } from "@/components/ui/Icons";
import type { VerificationOutcome } from "./verify";
import styles from "./verifier.module.css";

const MAX_READOUT_CHARS = 550;

function buildSummaryText(outcome: VerificationOutcome): string {
  switch (outcome.status) {
    case "VALID":
      return `Veredicto: documento válido. ${outcome.credentialTypeLabel} emitido por ${outcome.issuerName}. La huella SHA-256 coincide con el registro vigente en Solana.`;
    case "REVOKED":
      return `Advertencia: credencial revocada. ${outcome.credentialTypeLabel} emitida por ${outcome.issuerName} fue revocada y ya no tiene validez oficial.`;
    case "UNVERIFIED_ISSUER":
      if (outcome.reason === "suspended") {
        return `Alerta: emisor suspendido. La huella existe en la cadena pero la entidad emisora está suspendida en el programa.`;
      }
      if (outcome.reason === "not-approved") {
        return `Alerta: emisor sin aprobación. La huella existe en la cadena pero la entidad emisora no tiene una aprobación vigente del administrador.`;
      }
      return `Alerta: emisor no verificado. La huella existe en la cadena pero la entidad emisora no figura en el directorio oficial verificado.`;
    case "TAMPERED":
      return `Alerta: documento alterado o no registrado. No existe ninguna credencial en Solana con esta huella SHA-256.`;
  }
}

export function VoiceReadButton({ outcome }: Readonly<{ outcome: VerificationOutcome }>) {
  const [status, setStatus] = useState<"idle" | "loading" | "playing">("idle");
  const [note, setNote] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);

  const stopPlayback = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    if (sourceRef.current) {
      try {
        sourceRef.current.stop();
      } catch {
        // Ignora si el nodo ya terminó.
      }
      sourceRef.current.disconnect();
      sourceRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setStatus("idle");
  }, []);

  useEffect(() => stopPlayback, [stopPlayback, outcome.docHashHex, outcome.status]);

  function speakWithBrowser(text: string): boolean {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "es-ES";
    utterance.rate = 0.98;
    utterance.onend = () => setStatus("idle");
    utterance.onerror = () => setStatus("idle");
    setStatus("playing");
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    return true;
  }

  async function handleToggle() {
    if (status !== "idle") {
      stopPlayback();
      return;
    }
    setNote(null);
    const text = buildSummaryText(outcome).slice(0, MAX_READOUT_CHARS);

    if (process.env.NEXT_PUBLIC_ENABLE_VOICE === "true") {
      const controller = new AbortController();
      abortRef.current = controller;
      setStatus("loading");
      try {
        const res = await fetch("/api/voice/read", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
          signal: controller.signal,
        });
        if (res.ok) {
          const buf = await res.arrayBuffer();
          const AudioCtx = window.AudioContext;
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const decoded = await ctx.decodeAudioData(buf);
          const source = ctx.createBufferSource();
          source.buffer = decoded;
          source.connect(ctx.destination);
          source.onended = () => stopPlayback();
          sourceRef.current = source;
          setStatus("playing");
          source.start(0);
          return;
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }

    if (!speakWithBrowser(text)) {
      setStatus("idle");
      setNote("Síntesis de voz no disponible en este navegador.");
    }
  }

  return (
    <div className={styles.voiceWrap}>
      <button
        type="button"
        className={styles.voiceBtn}
        aria-pressed={status === "playing"}
        disabled={status === "loading"}
        onClick={handleToggle}
      >
        {status === "playing" ? <SquareStopIcon width={15} height={15} /> : <VolumeIcon width={15} height={15} />}
        <span>
          {status === "loading" ? "Preparando audio…" : status === "playing" ? "Detener lectura" : "Escuchar dictamen"}
        </span>
      </button>
      {note && (
        <span role="status" className={styles.voiceNote}>
          {note}
        </span>
      )}
    </div>
  );
}
