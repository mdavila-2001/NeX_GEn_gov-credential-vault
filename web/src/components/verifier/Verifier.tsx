"use client";

import { useCallback, useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { AlertTriangleIcon, LockVaultIcon, UploadPdfIcon, XOctagonIcon } from "@/components/ui/Icons";
import { hashFile } from "@/lib/crypto";
import { getVaultApi } from "@/lib/api/client";
import { getCredentialRepository } from "@/lib/solana";
import { logOutcome, isPdf, verifyDocHash, type VerificationOutcome } from "./verify";
import { VerificationResultCard } from "./VerificationResultCard";
import styles from "./verifier.module.css";

type State =
  | { phase: "idle"; notice?: string }
  | { phase: "hashing"; fileName: string }
  | { phase: "querying"; fileName: string }
  | { phase: "done"; fileName: string; outcome: VerificationOutcome }
  | { phase: "error"; fileName: string; message: string };

const BUSY_LABEL = {
  hashing: "Calculando huella del documento…",
  querying: "Consultando Solana…",
} as const;

export function Verifier() {
  const [state, setState] = useState<State>({ phase: "idle" });
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const runId = useRef(0);

  const verify = useCallback(async (file: File) => {
    if (!isPdf(file)) {
      setState({ phase: "idle", notice: `«${file.name}» no es un PDF. Selecciona un archivo .pdf.` });
      return;
    }
    const id = ++runId.current;
    const current = () => id === runId.current;
    setState({ phase: "hashing", fileName: file.name });
    let docHash: Uint8Array;
    try {
      docHash = await hashFile(file);
    } catch (e) {
      if (!current()) return;
      console.error(e);
      setState({
        phase: "error",
        fileName: file.name,
        message: "No se pudo leer o calcular la huella del PDF en este navegador.",
      });
      return;
    }
    if (!current()) return;
    setState({ phase: "querying", fileName: file.name });
    try {
      const api = getVaultApi();
      const outcome = await verifyDocHash(docHash, { repo: getCredentialRepository(), api });
      if (!current()) return;
      setState({ phase: "done", fileName: file.name, outcome });
      logOutcome(outcome, api);
    } catch (e) {
      if (!current()) return;
      console.error(e);
      setState({
        phase: "error",
        fileName: file.name,
        message: "No pudimos consultar Solana. Revisa tu conexión e inténtalo de nuevo.",
      });
    }
  }, []);

  const reset = () => {
    runId.current++;
    setState({ phase: "idle" });
    if (inputRef.current) inputRef.current.value = "";
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) void verify(file);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      inputRef.current?.click();
    }
  };

  const busy = state.phase === "hashing" || state.phase === "querying";
  const showDropzone = state.phase === "idle" || state.phase === "error";

  return (
    <main className={styles.main}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>VERIFICACIÓN PÚBLICA · SIN WALLET</p>
        <h1>Verificar documento</h1>
        <p>
          Arrastra el PDF de la credencial para comprobar si es auténtico y sigue vigente. No necesitas wallet ni
          cuenta.
        </p>
        <ul className={styles.specStrip}>
          <li>Cálculo local Web Crypto (SHA-256)</li>
          <li>Consulta directa PDA en Solana</li>
          <li>Cero subida de archivos al servidor</li>
        </ul>
      </header>

      <div className={styles.layoutGrid}>
        <div className={styles.primaryColumn}>
          {showDropzone && (
            <div
              className={`${styles.dropzone} ${dragging ? styles.dragging : ""}`}
              role="button"
              tabIndex={0}
              aria-label="Seleccionar o arrastrar un PDF para verificar"
              onClick={() => inputRef.current?.click()}
              onKeyDown={onKeyDown}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
            >
              <span className={styles.dropIcon} aria-hidden="true">
                <UploadPdfIcon width={22} height={22} />
              </span>
              <strong>Arrastra un PDF aquí</strong>
              <span className={styles.dropHint}>o pulsa para seleccionarlo desde tu equipo (sólo archivos .pdf)</span>
            </div>
          )}
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            className={styles.fileInput}
            tabIndex={-1}
            aria-hidden="true"
            data-testid="file-input"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void verify(file);
              e.target.value = "";
            }}
          />

          <div aria-live="polite" className={styles.live} data-testid="live-region">
            {state.phase === "idle" && state.notice && (
              <p className={styles.notice} role="alert">
                <AlertTriangleIcon width={18} height={18} className={styles.inlineIcon} />
                <span>{state.notice}</span>
              </p>
            )}
            {busy && (
              <p className={styles.busy}>
                <span className={styles.spinner} aria-hidden="true" />
                <span>
                  {BUSY_LABEL[state.phase]} <span className={styles.fileName}>{state.fileName}</span>
                </span>
              </p>
            )}
            {state.phase === "error" && (
              <p className={styles.errorBox}>
                <XOctagonIcon width={18} height={18} className={styles.inlineIcon} />
                <span>
                  <strong>{state.message}</strong> <span className={styles.fileName}>{state.fileName}</span>
                </span>
              </p>
            )}
            {state.phase === "done" && <VerificationResultCard outcome={state.outcome} fileName={state.fileName} />}
          </div>

          {state.phase === "done" && (
            <button type="button" className={styles.secondary} onClick={reset}>
              Verificar otro archivo
            </button>
          )}

          <aside className={styles.privacy} aria-label="Garantía de privacidad">
            <span className={styles.privacyIcon} aria-hidden="true">
              <LockVaultIcon width={18} height={18} />
            </span>
            <p>
              Tu PDF <strong>no sale de este dispositivo</strong>: su huella digital (SHA-256) se calcula en el
              navegador y sólo esa huella se compara con el registro público en Solana.
            </p>
          </aside>
        </div>

        <aside className={styles.guideCard} aria-labelledby="verdict-guide-title">
          <div className={styles.guideHead}>
            <p className={styles.guideEyebrow}>INTERPRETACIÓN OFICIAL</p>
            <h2 id="verdict-guide-title">Guía de dictámenes</h2>
          </div>
          <ul className={styles.guideList}>
            <li>
              <span className={`${styles.guideTag} ${styles.guideValid}`}>VÁLIDO</span>
              <p>Huella registrada en Solana, estado activo y entidad emisora confirmada en el directorio oficial.</p>
            </li>
            <li>
              <span className={`${styles.guideTag} ${styles.guideWarn}`}>REVOCADO</span>
              <p>El archivo coincide con la huella emitida, pero la institución invalidó el documento en cadena.</p>
            </li>
            <li>
              <span className={`${styles.guideTag} ${styles.guideError}`}>ALTERADO / NO VERIFICADO</span>
              <p>El PDF fue modificado (cambia al menos 1 bit), no existe en Solana o proviene de un emisor no oficial.</p>
            </li>
          </ul>
        </aside>
      </div>
    </main>
  );
}
