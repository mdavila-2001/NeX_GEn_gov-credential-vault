import { AlertTriangleIcon, ExternalLinkIcon, ShieldCheckIcon, XOctagonIcon } from "@/components/ui/Icons";
import { explorerUrl } from "@/lib/solana";
import { shortAddress, type VerificationOutcome } from "./verify";
import { VoiceReadButton } from "./VoiceReadButton";
import styles from "./verifier.module.css";

const dateFmt = new Intl.DateTimeFormat("es-BO", { dateStyle: "long", timeStyle: "short" });

const HEADINGS = {
  VALID: {
    icon: ShieldCheckIcon,
    code: "DICTAMEN: AUTÉNTICO Y VIGENTE",
    title: "VÁLIDO",
    text: "El documento es auténtico y la credencial está vigente.",
    cls: "valid",
  },
  REVOKED: {
    icon: AlertTriangleIcon,
    code: "DICTAMEN: CREDENCIAL REVOCADA",
    title: "REVOCADO",
    text: "El documento es auténtico, pero la institución emisora revocó esta credencial.",
    cls: "revoked",
  },
  TAMPERED: {
    icon: XOctagonIcon,
    code: "DICTAMEN: HUELLA NO REGISTRADA",
    title: "ALTERADO / NO REGISTRADO",
    text: "No existe ninguna credencial con esta huella. El documento fue modificado o nunca fue registrado.",
    cls: "tampered",
  },
  UNVERIFIED_ISSUER: {
    icon: XOctagonIcon,
    code: "DICTAMEN: EMISOR NO VERIFICADO",
    title: "EMISOR NO VERIFICADO",
    text: "La huella está registrada en Solana, pero la institución que la emitió no figura en el registro oficial de emisores verificados (o no se pudo confirmar). No aceptes este documento como válido.",
    cls: "tampered",
  },
} as const;

const SUSPENDED_ISSUER_TEXT =
  "La huella está registrada en Solana, pero la institución que la emitió está suspendida (o ya no figura registrada) en el programa. No aceptes este documento como válido sin confirmarlo con la institución.";

function unverifiedText(outcome: VerificationOutcome): string | null {
  if (outcome.status !== "UNVERIFIED_ISSUER") return null;
  if (outcome.reason === "suspended") return SUSPENDED_ISSUER_TEXT;
  if (outcome.reason === "not-approved") return NOT_APPROVED_ISSUER_TEXT;
  return null;
}

const NOT_APPROVED_ISSUER_TEXT =
  "La huella está registrada en Solana, pero la institución que la emitió no cuenta con una aprobación vigente del administrador del programa. No aceptes este documento como válido sin confirmarlo con la institución.";

export function VerificationResultCard({
  outcome,
  fileName,
}: Readonly<{ outcome: VerificationOutcome; fileName: string }>) {
  const h = HEADINGS[outcome.status];
  const StatusIcon = h.icon;
  const text = unverifiedText(outcome) ?? h.text;
  return (
    <section
      className={`${styles.result} ${styles[h.cls]}`}
      aria-labelledby="result-title"
      data-status={outcome.status}
    >
      <div className={styles.resultHead}>
        <div className={styles.resultTitleGroup}>
          <span className={styles.badge} aria-hidden="true">
            <StatusIcon width={20} height={20} />
          </span>
          <div>
            <p className={styles.verdictCode}>{h.code}</p>
            <h2 id="result-title">{h.title}</h2>
            <p>{text}</p>
          </div>
        </div>
        <VoiceReadButton outcome={outcome} />
      </div>

      <dl className={styles.details}>
        <div>
          <dt>Archivo verificado</dt>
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
              <dd className={styles.tabular}>
                <time dateTime={outcome.issuedAt.toISOString()}>{dateFmt.format(outcome.issuedAt)}</time>
              </dd>
            </div>
          </>
        )}
        {outcome.status === "REVOKED" && (
          <div>
            <dt>Fecha de revocación</dt>
            <dd className={styles.tabular}>
              <time dateTime={outcome.revokedAt.toISOString()}>{dateFmt.format(outcome.revokedAt)}</time>
            </dd>
          </div>
        )}
      </dl>

      <div className={styles.proofBlock}>
        <div className={styles.proofRow}>
          <span className={styles.proofLabel}>Huella SHA-256 (32 bytes)</span>
          <code className={styles.hash}>{outcome.docHashHex}</code>
        </div>
        {outcome.status !== "TAMPERED" && (
          <div className={styles.proofRow}>
            <span className={styles.proofLabel}>Cuenta PDA en Solana</span>
            <div className={styles.pdaLine}>
              <code className={styles.hash}>{outcome.pda}</code>
              <a
                className={styles.explorer}
                href={explorerUrl("address", outcome.pda)}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span>Ver en Solana Explorer</span>
                <ExternalLinkIcon width={14} height={14} />
              </a>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
