import type { Metadata } from "next";
import { VaultViewer } from "@/components/vault/VaultViewer";
import styles from "@/components/vault/vault.module.css";

export const metadata: Metadata = {
  title: "Mi bóveda",
  description: "Abre tu credencial cifrada directamente en tu navegador. La llave nunca sale de tu dispositivo.",
  robots: { index: false },
  referrer: "no-referrer",
};

export default function BovedaPage() {
  return (
    <main className={styles.main}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>BÓVEDA CIUDADANA · LLAVE EN FRAGMENTO LOCAL</p>
        <h1>Mi bóveda</h1>
        <p>
          Tu credencial se descifra en este dispositivo. La llave viaja en el fragmento del enlace
          (<code>#…</code>), que tu navegador nunca envía al servidor.
        </p>
      </header>
      <VaultViewer />
    </main>
  );
}
