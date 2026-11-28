import type { Metadata } from "next";
import styles from "../page.module.css";

export const metadata: Metadata = { title: "Mi bóveda" };

export default function BovedaPage() {
  return (
    <main className={styles.main}>
      <h1>Mi bóveda</h1>
      <p className={styles.placeholder}>Bóveda ciudadana — pendiente (sesión E).</p>
    </main>
  );
}
