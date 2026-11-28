import Link from "next/link";
import styles from "./page.module.css";

const SECTIONS = [
  {
    href: "/verificar",
    title: "Verificar un documento",
    body: "Arrastra el PDF recibido. Se calcula su huella SHA-256 en tu navegador y se consulta Solana. No necesitas wallet.",
  },
  {
    href: "/emitir",
    title: "Emitir credencial",
    body: "Para instituciones autorizadas: cifra el documento en el navegador y registra su huella on-chain.",
  },
  {
    href: "/panel",
    title: "Panel institucional",
    body: "Consulta las credenciales emitidas por tu institución y revoca las que correspondan.",
  },
  {
    href: "/boveda",
    title: "Mi bóveda",
    body: "Abre el enlace que te entregó la institución para descifrar y descargar tu documento original.",
  },
];

export default function Home() {
  return (
    <main className={styles.main}>
      <section className={styles.hero}>
        <h1>Documentos oficiales verificables sin exponer datos personales</h1>
        <p>
          La huella matemática del documento y el sello de la institución viven en Solana. El archivo original se
          cifra en tu dispositivo y nunca viaja legible por internet.
        </p>
      </section>
      <section className={styles.grid}>
        {SECTIONS.map((s) => (
          <Link key={s.href} href={s.href} className={styles.card}>
            <h2>{s.title}</h2>
            <p>{s.body}</p>
          </Link>
        ))}
      </section>
    </main>
  );
}
