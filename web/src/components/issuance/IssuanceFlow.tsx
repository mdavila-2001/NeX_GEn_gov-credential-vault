"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { TransactionSendingSigner } from "@solana/kit";
import { BuildingColumnsIcon, CheckIcon, FileStampIcon, WalletIcon, XOctagonIcon } from "@/components/ui/Icons";
import { useVaultSigner } from "@/components/wallet/WalletProvider";
import { MAX_ENCRYPTED_BLOB_BYTES } from "@/lib/api/schemas";
import type { SignMessageFn } from "@/lib/api/uploadAuth";
import { ENC_MIN_LENGTH } from "@/lib/crypto";
import { REQUIRE_ISSUER_APPROVAL, getCredentialRepository, isApprovalInForce } from "@/lib/solana";
import {
  CREDENTIAL_TYPE_LABELS,
  CredentialType,
  INSTITUTION_CATEGORY_LABELS,
  type IssuerAccount,
} from "@/types/credential";
import { describeIssueError, runIssuance, STEP_LABELS, STEP_ORDER, type IssueResult, type IssueStep } from "./issueFlow";
import { IssueSuccess } from "./IssueSuccess";
import styles from "./issuance.module.css";

type IssuerState = { status: "loading" } | { status: "ready"; issuer: IssuerAccount | null; approved: boolean };

/** El `.enc` añade cabecera 0x01 + IV + tag GCM al PDF y debe caber en el límite del servidor (4 MiB). */
const MAX_PDF_BYTES = MAX_ENCRYPTED_BLOB_BYTES - ENC_MIN_LENGTH;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function IssuanceFlow() {
  const { signer, isMock, signMessage } = useVaultSigner();
  if (!signer) {
    return (
      <div className={`${styles.notice} ${styles.emptyState}`} role="status">
        <span className={styles.noticeIcon} aria-hidden="true">
          <WalletIcon width={20} height={20} />
        </span>
        <h2>Conecta tu wallet institucional</h2>
        <p>Para emitir credenciales necesitas conectar la wallet de tu institución con el botón de la parte superior.</p>
      </div>
    );
  }
  return <IssuanceFlowInner key={signer.address} signer={signer} isMock={isMock} signMessage={signMessage} />;
}

interface InnerProps {
  signer: TransactionSendingSigner;
  isMock: boolean;
  signMessage: SignMessageFn | null;
}

function IssuanceFlowInner({ signer, isMock, signMessage }: Readonly<InnerProps>) {
  const [issuerState, setIssuerState] = useState<IssuerState>({ status: "loading" });
  const [credentialType, setCredentialType] = useState<CredentialType>(CredentialType.AcademicDegree);
  const [file, setFile] = useState<File | null>(null);
  const [step, setStep] = useState<IssueStep | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<IssueResult | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const address = signer.address;
  useEffect(() => {
    let cancelled = false;
    const repo = getCredentialRepository();
    Promise.all([repo.getIssuer(address), REQUIRE_ISSUER_APPROVAL ? repo.getApproval(address) : null])
      .then(
        ([issuer, approval]) =>
          !cancelled &&
          setIssuerState({ status: "ready", issuer, approved: isApprovalInForce(approval, REQUIRE_ISSUER_APPROVAL) }),
      )
      .catch(() => !cancelled && setIssuerState({ status: "ready", issuer: null, approved: false }));
    return () => {
      cancelled = true;
    };
  }, [address]);

  if (issuerState.status === "loading") {
    return (
      <div className={styles.notice} role="status">
        <p className={styles.loadingRow}>
          <span className={styles.spinner} aria-hidden="true" />
          <span>Comprobando la institución…</span>
        </p>
      </div>
    );
  }
  const { issuer, approved } = issuerState;
  if (!issuer) {
    return (
      <div className={`${styles.notice} ${styles.blocked}`} role="alert">
        <span className={styles.blockedIcon} aria-hidden="true">
          <XOctagonIcon width={20} height={20} />
        </span>
        <h2>Institución no registrada</h2>
        <p>Esta wallet no está registrada como institución emisora. Contacta al administrador del protocolo.</p>
      </div>
    );
  }
  if (!issuer.isActive) {
    return (
      <div className={`${styles.notice} ${styles.blocked}`} role="alert">
        <span className={styles.blockedIcon} aria-hidden="true">
          <XOctagonIcon width={20} height={20} />
        </span>
        <h2>Institución suspendida</h2>
        <p>{issuer.name} está suspendida y no puede emitir credenciales mientras dure la suspensión.</p>
      </div>
    );
  }

  if (!approved) {
    return (
      <div className={`${styles.notice} ${styles.blocked}`} role="alert">
        <span className={styles.blockedIcon} aria-hidden="true">
          <XOctagonIcon width={20} height={20} />
        </span>
        <h2>Institución pendiente de aprobación</h2>
        <p>
          {issuer.name} está registrada, pero el administrador del programa aún no la aprobó (o retiró su aprobación),
          por lo que no puede emitir credenciales.
        </p>
      </div>
    );
  }

  if (result) {
    return (
      <IssueSuccess
        result={result}
        onReset={() => {
          setResult(null);
          setFile(null);
          setStep(null);
        }}
      />
    );
  }

  const busy = step !== null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!file || !signer || busy) return;
    setError(null);
    try {
      setResult(await runIssuance({ file, credentialType, signer, signMessage, onStep: setStep }));
    } catch (err) {
      setError(describeIssueError(err));
    } finally {
      setStep(null);
    }
  }

  function onFile(f: File | null) {
    setError(null);
    if (f && f.type !== "application/pdf" && !f.name.toLowerCase().endsWith(".pdf")) {
      setError("El archivo debe ser un PDF.");
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
      return;
    }
    if (f && f.size > MAX_PDF_BYTES) {
      setError("El PDF supera el máximo permitido de 4 MB.");
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
      return;
    }
    setFile(f);
  }

  return (
    <form className={styles.form} onSubmit={onSubmit} aria-busy={busy}>
      <div className={styles.issuerBar}>
        <span className={styles.issuerIcon} aria-hidden="true">
          <BuildingColumnsIcon width={18} height={18} />
        </span>
        <div className={styles.issuerMeta}>
          <span className={styles.issuerEyebrow}>Institución emisora activa</span>
          <p className={styles.issuerLine}>
            <strong>{issuer.name}</strong> · {INSTITUTION_CATEGORY_LABELS[issuer.category]}
            {isMock && " (demo)"}
          </p>
        </div>
        <span className={styles.issuerActivePill}>
          <span className={styles.liveDot} aria-hidden="true" />
          Activa
        </span>
      </div>

      <div className={styles.field}>
        <label htmlFor="credential-type">Tipo de credencial</label>
        <select
          id="credential-type"
          value={credentialType}
          disabled={busy}
          onChange={(e) => setCredentialType(Number(e.target.value) as CredentialType)}
        >
          {Object.entries(CREDENTIAL_TYPE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.field}>
        <label htmlFor="pdf-file">Documento PDF</label>
        <input
          id="pdf-file"
          ref={fileInput}
          type="file"
          accept="application/pdf,.pdf"
          disabled={busy}
          aria-describedby="pdf-help"
          onChange={(e) => onFile(e.target.files?.[0] ?? null)}
        />
        {file && (
          <p className={styles.fileChip}>
            <FileStampIcon width={15} height={15} />
            <span>{file.name}</span>
            <span className={styles.fileSize}>{formatBytes(file.size)}</span>
          </p>
        )}
        <p id="pdf-help" className={styles.help}>
          El PDF se cifra en tu navegador: sólo su huella pública y la copia cifrada salen de este dispositivo.
        </p>
      </div>

      {error && (
        <p className={styles.error} role="alert">
          <XOctagonIcon width={16} height={16} />
          <span>{error}</span>
        </p>
      )}

      <button type="submit" className={styles.primary} disabled={!file || busy}>
        {busy ? "Emitiendo…" : "Emitir credencial"}
      </button>

      {busy && (
        <ol className={styles.steps} aria-live="polite" aria-label="Progreso de la emisión">
          {STEP_ORDER.map((s) => {
            const idx = STEP_ORDER.indexOf(s);
            const cur = STEP_ORDER.indexOf(step);
            const state = idx < cur ? "done" : idx === cur ? "active" : "todo";
            return (
              <li key={s} className={styles[state]} aria-current={state === "active" ? "step" : undefined}>
                <span aria-hidden="true" className={styles.marker}>
                  {state === "done" ? <CheckIcon width={13} height={13} /> : idx + 1}
                </span>
                <span>{STEP_LABELS[s]}</span>
              </li>
            );
          })}
        </ol>
      )}
    </form>
  );
}
