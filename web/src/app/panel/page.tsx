import type { Metadata } from "next";
import styles from "../page.module.css";

export const metadata: Metadata = { title: "Panel institucional" };

export default function PanelPage() {
  return (
    <main className={styles.main}>
      <h1>Panel institucional</h1>
      <p className={styles.placeholder}>Panel y revocación — pendiente (sesión D).</p>
    </main>
  );
}
