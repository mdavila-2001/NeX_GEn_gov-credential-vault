"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { explorerUrl } from "@/lib/solana";
import type { IssueResult } from "./issueFlow";
import styles from "./issuance.module.css";

export function IssueSuccess({ result, onReset }: { result: IssueResult; onReset: () => void }) {
  const link = `${window.location.origin}/boveda#${result.fragment}`;
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState<"ok" | "fail" | null>(null);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(link, { errorCorrectionLevel: "M", margin: 2, width: 280 })
      .then((url) => !cancelled && setQr(url))
      .catch(() => !cancelled && setQr(null));
    return () => {
      cancelled = true;
    };
  }, [link]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied("ok");
    } catch {
      setCopied("fail");
    }
  }

  return (
    <section className={styles.success} aria-labelledby="success-title">
      <h2 id="success-title">Credencial emitida</h2>
      <p className={styles.muted}>La huella quedó registrada en Solana y el documento cifrado está guardado.</p>

      <div className={styles.warning} role="alert">
        <strong>Guarda este enlace ahora.</strong> La llave de descifrado existe únicamente dentro de este enlace: no se
        almacena en ningún servidor y <strong>no se puede recuperar</strong>. Si lo pierdes, nadie podrá abrir el documento.
      </div>

      <label htmlFor="vault-link" className={styles.linkLabel}>
        Enlace a la bóveda del ciudadano
      </label>
      <textarea id="vault-link" readOnly rows={4} value={link} className={styles.linkBox} onFocus={(e) => e.currentTarget.select()} />
      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={copy}>
          Copiar enlace
        </button>
        <span role="status" className={copied === "fail" ? styles.errorText : styles.muted}>
          {copied === "ok" && "Enlace copiado."}
          {copied === "fail" && "No se pudo copiar: selecciónalo y cópialo manualmente."}
        </span>
      </div>

      {qr && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className={styles.qr} src={qr} width={280} height={280} alt="Código QR con el enlace a la bóveda" />
      )}

      <dl className={styles.meta}>
        <dt>Huella (SHA-256)</dt>
        <dd>
          <code>{result.docHashHex}</code>
        </dd>
        <dt>Transacción</dt>
        <dd>
          <a href={explorerUrl("tx", result.signature)} target="_blank" rel="noopener noreferrer">
            Ver en el explorador de Solana
          </a>
        </dd>
      </dl>

      <button type="button" className={styles.secondary} onClick={onReset}>
        Emitir otra credencial
      </button>
    </section>
  );
}
