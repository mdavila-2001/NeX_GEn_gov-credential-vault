import { AlertTriangleIcon, ExternalLinkIcon, ShieldCheckIcon, XOctagonIcon } from "@/components/ui/Icons";
import { explorerUrl } from "@/lib/solana";
import { shortAddress, type VerificationOutcome } from "./verify";
import styles from "./verifier.module.css";

const dateFmt = new Intl.DateTimeFormat("es-BO", { dateStyle: "long", timeStyle: "short" });

const HEADINGS = {
  VALID: {
    icon: ShieldCheckIcon,
    title: "VÁLIDO",
    text: "El documento es auténtico y la credencial está vigente.",
    cls: "valid",
  },
  REVOKED: {
    icon: AlertTriangleIcon,
    title: "REVOCADO",
    text: "El documento es auténtico, pero la institución emisora revocó esta credencial.",
    cls: "revoked",
  },
  TAMPERED: {
    icon: XOctagonIcon,
    title: "ALTERADO / NO REGISTRADO",
    text: "No existe ninguna credencial con esta huella. El documento fue modificado o nunca fue registrado.",
    cls: "tampered",
  },
  UNVERIFIED_ISSUER: {
    icon: XOctagonIcon,
    title: "EMISOR NO VERIFICADO",
    text: "La huella está registrada en Solana, pero la institución que la emitió no figura en el registro oficial de emisores verificados (o no se pudo confirmar). No aceptes este documento como válido.",
    cls: "tampered",
  },
} as const;

export function VerificationResultCard({
  outcome,
  fileName,
}: Readonly<{ outcome: VerificationOutcome; fileName: string }>) {
  const h = HEADINGS[outcome.status];
  const StatusIcon = h.icon;
  return (
    <section
      className={`${styles.result} ${styles[h.cls]}`}
      aria-labelledby="result-title"
      data-status={outcome.status}
    >
      <div className={styles.resultHead}>
        <span className={styles.badge} aria-hidden="true">
          <StatusIcon width={22} height={22} />
        </span>
        <div>
          <h2 id="result-title">{h.title}</h2>
          <p>{h.text}</p>
        </div>
      </div>

      <dl className={styles.details}>
        <div>
          <dt>Archivo</dt>
          <dd>{fileName}</dd>
        </div>
        {outcome.status !== "TAMPERED" && (
          <>
            <div>
              <dt>Tipo de credencial</dt>
              <dd>{outcome.credentialTypeLabel}</dd>
            </div>
            <div>
              <dt>Institución emisora</dt>
              <dd title={outcome.issuerAddress}>
                {outcome.issuerName}
                {outcome.issuerName !== shortAddress(outcome.issuerAddress) && (
                  <span className={styles.sub}> · {shortAddress(outcome.issuerAddress)}</span>
                )}
              </dd>
            </div>
            <div>
              <dt>Fecha de emisión</dt>
              <dd>
                <time dateTime={outcome.issuedAt.toISOString()}>{dateFmt.format(outcome.issuedAt)}</time>
              </dd>
            </div>
          </>
        )}
        {outcome.status === "REVOKED" && (
          <div>
            <dt>Fecha de revocación</dt>
            <dd>
              <time dateTime={outcome.revokedAt.toISOString()}>{dateFmt.format(outcome.revokedAt)}</time>
            </dd>
          </div>
        )}
        <div>
          <dt>Huella SHA-256</dt>
          <dd>
            <code className={styles.hash}>{outcome.docHashHex}</code>
          </dd>
        </div>
      </dl>

      {outcome.status !== "TAMPERED" && (
        <a className={styles.explorer} href={explorerUrl("address", outcome.pda)} target="_blank" rel="noopener noreferrer">
          <span>Ver registro en Solana Explorer</span>
          <ExternalLinkIcon width={15} height={15} />
        </a>
      )}
    </section>
  );
}
