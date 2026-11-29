"use client";

import { useEffect, useId, useRef } from "react";
import { AlertTriangleIcon } from "@/components/ui/Icons";
import { CREDENTIAL_TYPE_LABELS, type CredentialRecord } from "@/types/credential";
import { abbreviateHash, toHex } from "./panelLogic";
import styles from "./panel.module.css";

interface Props {
  record: CredentialRecord | null;
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Diálogo modal nativo (`<dialog>`): foco atrapado, Esc para cerrar y rol accesible. */
export function RevokeDialog({ record, busy, error, onCancel, onConfirm }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dlg = ref.current;
    if (!dlg) return;
    if (record && !dlg.open) dlg.showModal();
    if (!record && dlg.open) dlg.close();
  }, [record]);

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby={titleId}
      aria-describedby={descId}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onCancel();
      }}
    >
      {record && (
        <div className={styles.dialogBody}>
          <div className={styles.dialogHead}>
            <span className={styles.dialogIcon} aria-hidden="true">
              <AlertTriangleIcon width={19} height={19} />
            </span>
            <h1 id={titleId}>¿Revocar esta credencial?</h1>
          </div>
          <div id={descId} className={styles.dialogContent}>
            <p className={styles.dialogTarget}>
              <strong>{CREDENTIAL_TYPE_LABELS[record.account.credentialType]}</strong> ·{" "}
              <code title={toHex(record.account.docHash)}>{abbreviateHash(toHex(record.account.docHash))}</code>
            </p>
            <p className={styles.warning}>
              Esta acción es <strong>irreversible</strong>: quedará registrada en Solana y el verificador público
              mostrará el documento como revocado. No podrás reactivarla; deberás emitir un documento nuevo.
            </p>
          </div>
          {error && (
            <p role="alert" className={styles.errorText}>
              {error}
            </p>
          )}
          <div className={styles.dialogActions}>
            <button type="button" className={styles.btn} onClick={onCancel} disabled={busy} autoFocus>
              Cancelar
            </button>
            <button type="button" className={styles.btnDanger} onClick={onConfirm} disabled={busy}>
              {busy ? "Revocando…" : "Revocar definitivamente"}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
