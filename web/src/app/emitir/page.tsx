import type { Metadata } from "next";
import { IssuanceFlow } from "@/components/issuance/IssuanceFlow";
import styles from "./emitir.module.css";

export const metadata: Metadata = { title: "Emitir credencial" };

export default function EmitirPage() {
  return (
    <main className={styles.main}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>EMISIÓN OFICIAL · FIRMA ON-CHAIN</p>
        <h1>Emitir credencial</h1>
        <p className={styles.lead}>
          Registra la huella de un documento en Solana y entrega al ciudadano un enlace privado a su copia cifrada.
        </p>
      </header>

      <div className={styles.workspaceGrid}>
        <div className={styles.primaryCol}>
          <IssuanceFlow />
        </div>

        <aside className={styles.specCard} aria-labelledby="issuance-spec-title">
          <div className={styles.specHead}>
            <p className={styles.specEyebrow}>PROTOCOLO DE EMISIÓN</p>
            <h2 id="issuance-spec-title">Flujo de 3 garantías</h2>
          </div>
          <ol className={styles.specList}>
            <li>
              <strong>01 · Hash y cifrado local</strong>
              <p>Se calcula SHA-256 (32 B) y se cifra el PDF con AES-256-GCM antes de salir del navegador.</p>
            </li>
            <li>
              <strong>02 · Respaldo cifrado (.enc)</strong>
              <p>La wallet firma una autorización Ed25519 anti-replay y sube el blob cifrado (máx. 4 MiB) al bucket privado.</p>
            </li>
            <li>
              <strong>03 · Sello en Solana Devnet</strong>
              <p>Se crea la PDA única [&quot;credential&quot;, doc_hash] y se entrega el fragmento único #k= al ciudadano.</p>
            </li>
          </ol>
        </aside>
      </div>
    </main>
  );
}
