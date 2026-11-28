import type { Metadata } from "next";
import { PanelClient } from "@/components/panel/PanelClient";
import styles from "../page.module.css";

export const metadata: Metadata = { title: "Panel institucional" };

export default function PanelPage() {
  return (
    <main className={styles.main}>
      <div className={styles.hero}>
        <h1>Panel institucional</h1>
        <p>Consulta las credenciales emitidas por tu institución y revoca las que ya no sean válidas.</p>
      </div>
      <PanelClient />
    </main>
  );
}
