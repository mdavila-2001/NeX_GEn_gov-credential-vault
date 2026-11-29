"use client";

import { useState, type FormEvent } from "react";
import { parseVaultFragment } from "@/lib/crypto";
import { extractFragment, type VaultLink } from "./openVault";
import styles from "./vault.module.css";

export function PasteLinkForm({ onLink }: { onLink: (link: VaultLink) => void }) {
  const [value, setValue] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    let link: VaultLink | null = null;
    try {
      link = parseVaultFragment(extractFragment(value));
    } catch {
      link = null;
    }
    if (!link) {
      setError("El enlace no es válido. Cópialo completo, incluyendo la parte que empieza con #c=.");
      return;
    }
    setError(null);
    setValue("");
    onLink(link);
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <label htmlFor="vault-link">Enlace de tu bóveda</label>
      <div className={styles.inputRow}>
        <input
          id="vault-link"
          type={visible ? "text" : "password"}
          autoComplete="off"
          spellCheck={false}
          placeholder="https://…/boveda#c=…&k=…"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "vault-link-err" : undefined}
        />
        <button
          type="button"
          className={styles.revealBtn}
          aria-pressed={visible}
          onClick={() => setVisible((v) => !v)}
        >
          {visible ? "Ocultar" : "Mostrar"}
        </button>
      </div>
      {error && (
        <p id="vault-link-err" className={styles.fieldError} role="alert">
          {error}
        </p>
      )}
      <button type="submit" className={styles.primary} disabled={!value.trim()}>
        Abrir mi credencial
      </button>
    </form>
  );
}
