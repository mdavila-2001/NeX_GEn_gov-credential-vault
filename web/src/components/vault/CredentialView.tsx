"use client";

import { explorerUrl } from "@/lib/solana";
import { CREDENTIAL_TYPE_LABELS } from "@/types/credential";
import { credentialFileName, type VaultSuccess } from "./openVault";
import styles from "./vault.module.css";

interface Props {
  docHashHex: string;
  result: VaultSuccess;
  pdfUrl: string | null;
  onForget: () => void;
}

export function CredentialView({ docHashHex, result, pdfUrl, onForget }: Readonly<Props>) {
  const { account, address } = result.record;
  const fmt = (s: bigint) =>
    new Date(Number(s) * 1000).toLocaleDateString("es", { year: "numeric", month: "long", day: "numeric" });
  const file = credentialFileName(docHashHex);

  return (
    <div className={styles.stack}>
      {!result.issuerVerified && (
        <div className={styles.revoked} role="alert">
          <strong>Emisor NO verificado</strong>
          <span>
            El documento coincide con su huella en Solana, pero la institución que lo registró no figura en el registro
            oficial de emisores verificados (o no se pudo confirmar). No lo presentes como credencial válida.
          </span>
        </div>
      )}

      {result.revoked && (
        <div className={styles.revoked} role="alert">
          <strong>Credencial REVOCADA</strong>
          <span>
            La institución emisora revocó esta credencial el {fmt(account.revokedAt)}. Ya no es válida, aunque
            puedes conservar una copia del archivo.
          </span>
        </div>
      )}

      <section className={styles.card} aria-labelledby="summary">
        <h2 id="summary">Resumen</h2>
        <dl className={styles.summary}>
          <dt>Tipo</dt>
          <dd>{CREDENTIAL_TYPE_LABELS[account.credentialType]}</dd>
          <dt>Emisor</dt>
          <dd>{result.issuerName ?? <code className={styles.break}>{account.issuer}</code>}</dd>
          <dt>Emitida</dt>
          <dd>{fmt(account.issuedAt)}</dd>
          <dt>Estado</dt>
          <dd>
            <span className={result.revoked ? styles.badgeBad : styles.badgeOk}>
              {result.revoked ? "Revocada" : "Activa"}
            </span>
          </dd>
          <dt>Integridad</dt>
          <dd>Verificada: la huella coincide con la registrada en la cadena</dd>
          <dt>Registro</dt>
          <dd>
            <a href={explorerUrl("address", address)} target="_blank" rel="noopener noreferrer">
              Ver en el explorador de Solana
            </a>
          </dd>
        </dl>
      </section>

      {pdfUrl && (
        <section className={styles.card} aria-labelledby="doc">
          <h2 id="doc">Documento</h2>
          <iframe className={styles.pdf} src={pdfUrl} title="Vista previa de la credencial" />
          <div className={styles.actions}>
            <a className={styles.primary} href={pdfUrl} download={file}>
              Descargar PDF
            </a>
            <button type="button" className={styles.secondary} onClick={onForget}>
              Olvidar enlace y cerrar
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
