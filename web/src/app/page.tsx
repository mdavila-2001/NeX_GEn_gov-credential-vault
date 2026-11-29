import Link from "next/link";
import {
  ArrowRightIcon,
  BuildingColumnsIcon,
  FileSearchIcon,
  FileStampIcon,
  LockVaultIcon,
} from "@/components/ui/Icons";
import styles from "./page.module.css";

const SECTIONS = [
  {
    href: "/verificar",
    title: "Verificar un documento",
    badge: "Público · Sin wallet",
    action: "Ir al verificador",
    icon: FileSearchIcon,
    body: "Arrastra el PDF recibido. Se calcula su huella SHA-256 en tu navegador y se consulta Solana. No necesitas wallet.",
  },
  {
    href: "/boveda",
    title: "Mi bóveda",
    badge: "Ciudadano · Llave local",
    action: "Abrir bóveda",
    icon: LockVaultIcon,
    body: "Abre el enlace que te entregó la institución para descifrar y descargar tu documento original.",
  },
  {
    href: "/emitir",
    title: "Emitir credencial",
    badge: "Institución · Wallet",
    action: "Emitir documento",
    icon: FileStampIcon,
    body: "Para instituciones autorizadas: cifra el documento en el navegador y registra su huella on-chain.",
  },
  {
    href: "/panel",
    title: "Panel institucional",
    badge: "Institución · Auditoría",
    action: "Gestionar registros",
    icon: BuildingColumnsIcon,
    body: "Consulta las credenciales emitidas por tu institución y revoca las que correspondan.",
  },
] as const;

const PILLARS = [
  {
    step: "01",
    title: "Huella local SHA-256",
    body: "El PDF se procesa íntegramente en la memoria del navegador; ningún dato personal sube a la cadena.",
  },
  {
    step: "02",
    title: "Cifrado extremo a extremo",
    body: "La copia .enc se cifra con AES-256-GCM y la llave viaja únicamente en el fragmento #k= del ciudadano.",
  },
  {
    step: "03",
    title: "Sello público e inmutable",
    body: "Registro PDA en Solana firmado por instituciones verificadas (MinEdu, SEGIP, UAGRM), con revocación al instante.",
  },
] as const;

export default function Home() {
  return (
    <main className={styles.main}>
      <section className={styles.hero}>
        <p className={styles.eyebrow}>
          <span className={styles.eyebrowDot} aria-hidden="true" />
          PROTOCOLO ZERO-PII · SOLANA DEVNET
        </p>
        <h1>Documentos oficiales verificables sin exponer datos personales</h1>
        <p className={styles.lead}>
          La huella matemática del documento y el sello de la institución viven en Solana. El archivo original se
          cifra en tu dispositivo y nunca viaja legible por internet.
        </p>
        <div className={styles.ctaRow}>
          <Link href="/verificar" className={styles.primaryCta}>
            <FileSearchIcon width={18} height={18} />
            <span>Verificar un documento</span>
            <span className={styles.ctaTag}>Sin wallet</span>
          </Link>
          <Link href="/boveda" className={styles.secondaryCta}>
            <LockVaultIcon width={18} height={18} />
            <span>Abrir mi bóveda</span>
          </Link>
        </div>
      </section>

      <section aria-label="Accesos principales" className={styles.grid}>
        {SECTIONS.map((s) => {
          const CardIcon = s.icon;
          return (
            <Link key={s.href} href={s.href} className={styles.card}>
              <div className={styles.cardTop}>
                <span className={styles.cardIcon} aria-hidden="true">
                  <CardIcon width={19} height={19} />
                </span>
                <span className={styles.cardBadge}>{s.badge}</span>
              </div>
              <h2>{s.title}</h2>
              <p>{s.body}</p>
              <span className={styles.cardFooter}>
                <span>{s.action}</span>
                <ArrowRightIcon width={16} height={16} className={styles.cardArrow} />
              </span>
            </Link>
          );
        })}
      </section>

      <section aria-labelledby="trust-heading" className={styles.trustStrip}>
        <div className={styles.trustHeader}>
          <p className={styles.trustEyebrow}>ARQUITECTURA DE CONFIANZA VERIFICABLE</p>
          <h2 id="trust-heading">Privacidad ciudadana por diseño criptográfico</h2>
        </div>
        <div className={styles.pillarGrid}>
          {PILLARS.map((p) => (
            <div key={p.step} className={styles.pillar}>
              <span className={styles.pillarStep}>{p.step}</span>
              <h3>{p.title}</h3>
              <p>{p.body}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
