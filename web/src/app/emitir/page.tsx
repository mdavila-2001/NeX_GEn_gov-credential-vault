import type { Metadata } from "next";
import styles from "../page.module.css";

export const metadata: Metadata = { title: "Emitir credencial" };

export default function EmitirPage() {
  return (
    <main className={styles.main}>
      <h1>Emitir credencial</h1>
      <p className={styles.placeholder}>Emisión institucional — pendiente (sesión C).</p>
    </main>
  );
}
