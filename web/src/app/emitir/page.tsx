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
      <IssuanceFlow />
    </main>
  );
}
