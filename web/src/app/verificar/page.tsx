import type { Metadata } from "next";
import styles from "../page.module.css";

export const metadata: Metadata = { title: "Verificar documento" };

export default function VerificarPage() {
  return (
    <main className={styles.main}>
      <h1>Verificar documento</h1>
      <p className={styles.placeholder}>Verificador público — pendiente (sesión B).</p>
    </main>
  );
}
