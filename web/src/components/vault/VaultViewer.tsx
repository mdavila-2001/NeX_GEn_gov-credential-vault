"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { LockVaultIcon, XOctagonIcon } from "@/components/ui/Icons";
import {
  decryptFile,
  fromHex,
  hashFile,
  importKeyB64u,
  parseVaultFragment,
  toHex,
} from "@/lib/crypto";
import { getVaultApi } from "@/lib/api/client";
import { REQUIRE_ISSUER_APPROVAL, getCredentialRepository } from "@/lib/solana";
import { PasteLinkForm } from "./PasteLinkForm";
import { CredentialView } from "./CredentialView";
import { openVault, type VaultLink, type VaultResult } from "./openVault";
import styles from "./vault.module.css";

const ERRORS: Record<string, { title: string; body: string }> = {
  "not-registered": {
    title: "Credencial no registrada",
    body: "No existe ninguna credencial en la cadena con esta huella. Revisa que el enlace esté completo o pide uno nuevo a tu institución.",
  },
  "file-not-found": {
    title: "Archivo no encontrado",
    body: "La credencial existe pero su archivo cifrado no está disponible. Contacta a la institución emisora.",
  },
  "invalid-key": {
    title: "Llave con formato inválido",
    body: "La llave del enlace no tiene el formato esperado. Copia el enlace completo, sin cortarlo.",
  },
  "wrong-key": {
    title: "Llave incorrecta",
    body: "No fue posible descifrar el archivo con esta llave. El enlace puede estar incompleto o el archivo fue alterado.",
  },
  "hash-mismatch": {
    title: "La huella no coincide",
    body: "El documento descifrado no coincide con la huella registrada en la cadena. No confíes en este archivo.",
  },
  network: {
    title: "No se pudo consultar",
    body: "Hubo un problema de red al consultar la cadena o el servidor. Inténtalo de nuevo en unos minutos.",
  },
};

function subscribeHash(cb: () => void) {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
}
const getHash = () => window.location.hash;
const getServerHash = () => "";

/** Quita `#c=…&k=…` de la barra de direcciones y del historial (la llave queda sólo en memoria). */
function clearFragmentFromUrl() {
  if (!window.location.hash) return;
  window.history.replaceState(null, "", window.location.pathname + window.location.search);
  window.dispatchEvent(new Event("hashchange"));
}

function safeParse(fragment: string): VaultLink | null {
  try {
    return parseVaultFragment(fragment);
  } catch {
    return null;
  }
}

type Outcome = { key: string; result: VaultResult; pdfUrl: string | null };

export function VaultViewer() {
  const hash = useSyncExternalStore(subscribeHash, getHash, getServerHash);
  const [pasted, setPasted] = useState<VaultLink | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  // Un enlace nuevo en la URL tiene prioridad; tras abrirlo, el fragmento se borra y el enlace vive en memoria.
  const link = (hash ? safeParse(hash) : null) ?? pasted;
  const docHashHex = link?.docHashHex;
  const keyB64u = link?.keyB64u;
  const linkKey = docHashHex && keyB64u ? `${docHashHex}:${keyB64u}:${retryCount}` : null;

  useEffect(() => {
    if (!docHashHex || !keyB64u) return;
    let cancelled = false;
    let url: string | null = null;
    const key = `${docHashHex}:${keyB64u}:${retryCount}`;
    const keepLinkInMemoryOnly = () => {
      setPasted({ docHashHex, keyB64u });
      clearFragmentFromUrl();
    };

    openVault(
      { docHashHex, keyB64u },
      {
        getCredential: (h) => getCredentialRepository().getCredential(h),
        getIssuerProfile: (w) => getVaultApi().getIssuerProfile(w),
        getIssuer: (a) => getCredentialRepository().getIssuer(a),
        getApproval: (a) => getCredentialRepository().getApproval(a),
        requireApproval: REQUIRE_ISSUER_APPROVAL,
        downloadEncrypted: (h) => getVaultApi().downloadEncrypted(h),
        importKey: importKeyB64u,
        decrypt: decryptFile,
        hash: hashFile,
        toHex,
        fromHex,
      },
    )
      .then((result) => {
        if (cancelled) return;
        if (result.ok) {
          url = URL.createObjectURL(new Blob([result.pdf as BlobPart], { type: "application/pdf" }));
        }
        setOutcome({ key, result, pdfUrl: url });
        keepLinkInMemoryOnly();
      })
      .catch(() => {
        if (cancelled) return;
        setOutcome({ key, result: { ok: false, kind: "network" }, pdfUrl: null });
        keepLinkInMemoryOnly();
      });

    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [docHashHex, keyB64u, retryCount]);

  const forget = useCallback(() => {
    clearFragmentFromUrl();
    setPasted(null);
    setOutcome(null);
  }, []);

  const current = outcome?.key === linkKey ? outcome : null;

  if (!link) {
    return (
      <section className={styles.card} aria-labelledby="no-link">
        <div className={styles.cardHead}>
          <span className={styles.cardIcon} aria-hidden="true">
            <LockVaultIcon width={19} height={19} />
          </span>
          <div>
            <h2 id="no-link">{hash ? "Enlace inválido" : "Necesitas tu enlace personal"}</h2>
            <p>
              {hash
                ? "El enlace no es válido o está incompleto. Asegúrate de copiarlo completo."
                : "Tu institución te entrega un enlace con la forma "}
              {!hash && <code className={styles.codePill}>/boveda#c=…&amp;k=…</code>}
              {!hash && ". Ábrelo desde tu correo o escanea el código QR que recibiste."}
            </p>
          </div>
        </div>
        <p className={styles.localNote}>
          También puedes pegarlo aquí; se procesa únicamente en tu navegador y la llave nunca se envía al servidor.
        </p>
        <PasteLinkForm onLink={setPasted} />
      </section>
    );
  }

  if (!current) {
    return (
      <section className={styles.card} role="status" aria-live="polite">
        <p className={styles.loading}>
          <span className={styles.spinner} aria-hidden="true" />
          <span>Descifrando tu credencial en este dispositivo…</span>
        </p>
      </section>
    );
  }

  if (!current.result.ok) {
    const err = ERRORS[current.result.kind];
    return (
      <section className={`${styles.card} ${styles.errorCard}`} role="alert">
        <div className={styles.cardHead}>
          <span className={styles.errorIcon} aria-hidden="true">
            <XOctagonIcon width={19} height={19} />
          </span>
          <div>
            <h2>{err.title}</h2>
            <p>{err.body}</p>
          </div>
        </div>
        <div className={styles.actions}>
          {current.result.kind === "network" && (
            <button type="button" className={styles.primary} onClick={() => setRetryCount((c) => c + 1)}>
              Reintentar
            </button>
          )}
          <button type="button" className={styles.secondary} onClick={forget}>
            Olvidar enlace y empezar de nuevo
          </button>
        </div>
      </section>
    );
  }

  return (
    <CredentialView
      docHashHex={link.docHashHex}
      result={current.result}
      pdfUrl={current.pdfUrl}
      onForget={forget}
    />
  );
}
