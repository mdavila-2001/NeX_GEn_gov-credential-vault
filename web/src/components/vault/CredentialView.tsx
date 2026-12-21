"use client";

import { AlertTriangleIcon, ExternalLinkIcon, ShieldCheckIcon } from "@/components/ui/Icons";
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
          <div className={styles.alertHead}>
            <AlertTriangleIcon width={19} height={19} />
            <strong>Emisor NO verificado</strong>
          </div>
          <span>
            {result.issuerActive === false
              ? "El documento coincide con su huella en Solana, pero la institución que lo registró está suspendida en el programa. No lo presentes como credencial válida sin confirmarlo con la institución."
              : !result.issuerApproved
              ? "El documento coincide con su huella en Solana, pero la institución que lo registró no cuenta con una aprobación vigente del administrador del programa. No lo presentes como credencial válida sin confirmarlo con la institución."
              : "El documento coincide con su huella en Solana, pero la institución que lo registró no figura en el registro oficial de emisores verificados (o no se pudo confirmar). No lo presentes como credencial válida."}
          </span>
        </div>
      )}

      {result.revoked && (
        <div className={styles.revoked} role="alert">
          <div className={styles.alertHead}>
            <AlertTriangleIcon width={19} height={19} />
            <strong>Credencial REVOCADA</strong>
          </div>
          <span>
            La institución emisora revocó esta credencial el {fmt(account.revokedAt)}. Ya no es válida, aunque puedes
            conservar una copia del archivo.
          </span>
        </div>
      )}

      <section className={styles.card} aria-labelledby="summary">
        <div className={styles.summaryHeader}>
          <h2 id="summary">Resumen de credencial</h2>
          <span className={result.revoked ? styles.badgeBad : styles.badgeOk}>
            <span className={styles.badgeDot} aria-hidden="true" />
            {result.revoked ? "Revocada" : "Activa"}
          </span>
        </div>
        <dl className={styles.summary}>
          <div>
            <dt>Tipo</dt>
            <dd>{CREDENTIAL_TYPE_LABELS[account.credentialType]}</dd>
          </div>
          <div>
            <dt>Emisor</dt>
            <dd>{result.issuerName ?? <code className={styles.break}>{account.issuer}</code>}</dd>
          </div>
          <div>
            <dt>Emitida</dt>
            <dd className={styles.tabular}>{fmt(account.issuedAt)}</dd>
          </div>
          <div>
            <dt>Integridad</dt>
            <dd className={styles.integrityCell}>
              <ShieldCheckIcon width={16} height={16} />
              <span>Verificada: la huella coincide con la registrada en la cadena</span>
            </dd>
          </div>
          <div>
            <dt>Registro on-chain</dt>
            <dd>
              <a
                href={explorerUrl("address", address)}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.explorerLink}
              >
                <span>Ver en el explorador de Solana</span>
                <ExternalLinkIcon width={14} height={14} />
              </a>
            </dd>
          </div>
        </dl>
      </section>

      {pdfUrl && (
        <section className={styles.card} aria-labelledby="doc">
          <div className={styles.docToolbar}>
            <h2 id="doc">Documento descifrado</h2>
            <div className={styles.actions}>
              <a className={styles.primary} href={pdfUrl} download={file}>
                Descargar PDF
              </a>
              <button type="button" className={styles.secondary} onClick={onForget}>
                Olvidar enlace y cerrar
              </button>
            </div>
          </div>
          <iframe className={styles.pdf} src={pdfUrl} title="Vista previa de la credencial" />
        </section>
      )}
    </div>
  );
}
