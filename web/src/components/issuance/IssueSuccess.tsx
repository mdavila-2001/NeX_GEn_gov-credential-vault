"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { AlertTriangleIcon, CheckIcon, CopyIcon, ExternalLinkIcon, ShieldCheckIcon } from "@/components/ui/Icons";
import { explorerUrl } from "@/lib/solana";
import type { IssueResult } from "./issueFlow";
import styles from "./issuance.module.css";

/** Enlace al explorador: la transacción si se conoce su firma, si no la cuenta de la credencial. */
function ExplorerEntry({ result }: Readonly<{ result: IssueResult }>) {
  const target = result.signature
    ? { label: "Transacción", href: explorerUrl("tx", result.signature) }
    : result.credentialAddress && { label: "Registro", href: explorerUrl("address", result.credentialAddress) };
  if (!target) return null;
  return (
    <div>
      <dt>{target.label}</dt>
      <dd>
        <a href={target.href} target="_blank" rel="noopener noreferrer" className={styles.explorerLink}>
          <span>Ver en el explorador de Solana</span>
          <ExternalLinkIcon width={14} height={14} />
        </a>
      </dd>
    </div>
  );
}

export function IssueSuccess({ result, onReset }: Readonly<{ result: IssueResult; onReset: () => void }>) {
  const link = `${window.location.origin}/boveda#${result.fragment}`;
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState<"ok" | "fail" | null>(null);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(link, { errorCorrectionLevel: "M", margin: 2, width: 220 })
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
      <div className={result.confirmed ? styles.successHead : styles.pendingHead}>
        <span className={result.confirmed ? styles.successIcon : styles.pendingIcon} aria-hidden="true">
          {result.confirmed ? <ShieldCheckIcon width={20} height={20} /> : <AlertTriangleIcon width={20} height={20} />}
        </span>
        <div>
          <h2 id="success-title">
            {result.confirmed ? "Credencial emitida" : "Emisión enviada, pendiente de confirmación"}
          </h2>
          <p className={styles.muted}>
            {result.confirmed
              ? "La huella quedó registrada en Solana y el documento cifrado está guardado."
              : "La transacción se envió pero Solana aún no la confirmó. Guarda el enlace y revisa la transacción en el explorador antes de entregarlo."}
          </p>
        </div>
      </div>

      <div className={styles.warning} role="alert">
        <AlertTriangleIcon width={18} height={18} className={styles.warnIcon} />
        <p>
          <strong>Guarda este enlace ahora.</strong> La llave de descifrado existe únicamente dentro de este enlace: no
          se almacena en ningún servidor y <strong>no se puede recuperar</strong>. Si lo pierdes, nadie podrá abrir el
          documento.
        </p>
      </div>

      <div className={styles.field}>
        <label htmlFor="vault-link" className={styles.linkLabel}>
          Enlace a la bóveda del ciudadano
        </label>
        <textarea
          id="vault-link"
          readOnly
          rows={3}
          value={link}
          className={styles.linkBox}
          onFocus={(e) => e.currentTarget.select()}
        />
      </div>

      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={copy}>
          {copied === "ok" ? <CheckIcon width={15} height={15} /> : <CopyIcon width={15} height={15} />}
          <span>{copied === "ok" ? "Enlace copiado" : "Copiar enlace"}</span>
        </button>
        <span role="status" className={copied === "fail" ? styles.errorText : styles.muted}>
          {copied === "ok" && "Enlace copiado."}
          {copied === "fail" && "No se pudo copiar: selecciónalo y cópialo manualmente."}
        </span>
      </div>

      {qr && (
        <div className={styles.qrCard}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={styles.qr} src={qr} width={220} height={220} alt="Código QR con el enlace a la bóveda" />
          <span className={styles.qrCaption}>Código QR de acceso ciudadano</span>
        </div>
      )}

      <dl className={styles.meta}>
        <div>
          <dt>Huella (SHA-256)</dt>
          <dd>
            <code>{result.docHashHex}</code>
          </dd>
        </div>
        <ExplorerEntry result={result} />
      </dl>

      <button type="button" className={styles.secondary} onClick={onReset}>
        Emitir otra credencial
      </button>
    </section>
  );
}
