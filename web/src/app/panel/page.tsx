import type { Metadata } from "next";
import { PanelClient } from "@/components/panel/PanelClient";
import styles from "@/components/panel/panel.module.css";

export const metadata: Metadata = { title: "Panel institucional" };

export default function PanelPage() {
  return (
    <main className={styles.pageMain}>
      <header className={styles.pageHeader}>
        <p className={styles.eyebrow}>GESTIÓN Y AUDITORÍA · REGISTRO ON-CHAIN</p>
        <h1>Panel institucional</h1>
        <p>Consulta las credenciales emitidas por tu institución y revoca las que ya no sean válidas.</p>
      </header>
      <PanelClient />
    </main>
  );
}
