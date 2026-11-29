import Link from "next/link";
import { ArrowRightIcon, BuildingColumnsIcon, FileSearchIcon } from "@/components/ui/Icons";
import styles from "./page.module.css";

const MODULES = [
  {
    href: "/verificar",
    code: "01",
    title: "Verificar documento",
    role: "Público · Sin wallet",
    body: "Calcula el SHA-256 en tu navegador y contrasta vigencia y emisor contra Solana Devnet.",
  },
  {
    href: "/boveda",
    code: "02",
    title: "Mi bóveda ciudadana",
    role: "Ciudadano · Llave #k",
    body: "Descifra localmente tu PDF .enc usando la llave contenida en el fragmento del enlace.",
  },
  {
    href: "/emitir",
    code: "03",
    title: "Emitir credencial",
    role: "Institución · Firma",
    body: "Cifra el documento con AES-256-GCM, respalda el .enc y ancla la huella on-chain.",
  },
  {
    href: "/panel",
    code: "04",
    title: "Panel institucional",
    role: "Institución · Auditoría",
    body: "Consulta emisiones indexadas por authority y ejecuta revocaciones irreversibles.",
  },
] as const;

const PROTOCOL_STEPS = [
  {
    index: "01",
    title: "Huella matemática local (SHA-256)",
    spec: "WEB CRYPTO · 32 BYTES",
    body: "El archivo PDF jamás abandona el dispositivo del verificador ni del emisor en texto plano; el navegador deriva un digest SHA-256 determinista para consultar la PDA en O(1).",
  },
  {
    index: "02",
    title: "Custodia cifrada y enlace soberano",
    spec: "AES-256-GCM · FRAGMENTO #k",
    body: "Sólo el blob binario .enc (versión 0x01 + IV aleatorio de 12 B + tag GCM) se almacena en el bucket privado. La llave simétrica viaja exclusivamente en el fragmento URL.",
  },
  {
    index: "03",
    title: "Registro inmutable y directorio verificado",
    spec: "SOLANA PDA · 223 BYTES",
    body: "El contrato gov_credential_vault ancla doc_hash, emisor, tipo y estado Active/Revoked. La validez pública exige coincidencia on-chain y alta institucional verificada.",
  },
] as const;

const INSTITUTIONS = [
  { code: "MINEDU", name: "Ministerio de Educación / SEDUCA", scope: "Diplomas de bachiller y actas" },
  { code: "SEGIP", name: "Servicio General de Identificación Personal", scope: "Certificados de identidad" },
  { code: "UNIV", name: "Universidades Públicas y Privadas", scope: "Títulos académicos profesionales" },
] as const;

export default function Home() {
  return (
    <main className={styles.main}>
      <section className={styles.heroCard}>
        <p className={styles.eyebrow}>
          SISTEMA DE CERTIFICACIÓN CRIPTOGRÁFICA · ESTADO PLURINACIONAL DE BOLIVIA (DEMO DEVNET)
        </p>
        <h1>Documentos oficiales verificables sin exponer datos personales</h1>
        <p className={styles.lead}>
          La huella SHA-256 del documento y el sello de la institución emisora viven en Solana Devnet. El archivo
          original se cifra en tu navegador con AES-256-GCM y nunca viaja legible por internet.
        </p>
        <div className={styles.ctaRow}>
          <Link href="/verificar" className={styles.primaryCta}>
            <FileSearchIcon width={17} height={17} />
            <span>Verificar Documento</span>
          </Link>
          <Link href="/panel" className={styles.secondaryCta}>
            <BuildingColumnsIcon width={17} height={17} />
            <span>Portal Institucional</span>
          </Link>
        </div>
      </section>

      <div className={styles.workspaceGrid}>
        <section aria-labelledby="protocol-heading" className={styles.ledgerCard}>
          <div className={styles.sectionHeader}>
            <p className={styles.sectionEyebrow}>ARQUITECTURA ZERO-PII</p>
            <h2 id="protocol-heading">Modelo estructural de verificación y custodia</h2>
          </div>

          <ol className={styles.ledgerList}>
            {PROTOCOL_STEPS.map((step) => (
              <li key={step.index} className={styles.ledgerRow}>
                <span className={styles.ledgerIndex}>{step.index}</span>
                <div className={styles.ledgerBody}>
                  <div className={styles.ledgerTop}>
                    <h3>{step.title}</h3>
                    <span className={styles.specTag}>{step.spec}</span>
                  </div>
                  <p>{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <aside className={styles.contextRail} aria-label="Accesos operativos y entidades soportadas">
          <div className={styles.railCard}>
            <div className={styles.sectionHeader}>
              <p className={styles.sectionEyebrow}>MÓDULOS DEL SISTEMA</p>
              <h2>Flujos operativos</h2>
            </div>
            <ul className={styles.moduleList}>
              {MODULES.map((m) => (
                <li key={m.href}>
                  <Link href={m.href} className={styles.moduleItem}>
                    <div className={styles.moduleTop}>
                      <span className={styles.moduleTitle}>
                        <code className={styles.moduleCode}>{m.code}</code>
                        {m.title}
                      </span>
                      <span className={styles.moduleRole}>{m.role}</span>
                    </div>
                    <p className={styles.moduleDesc}>{m.body}</p>
                    <span className={styles.moduleAction}>
                      Abrir módulo <ArrowRightIcon width={14} height={14} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className={styles.railCard}>
            <div className={styles.sectionHeader}>
              <p className={styles.sectionEyebrow}>ENTIDADES SOPORTADAS</p>
              <h2>Catálogo institucional</h2>
            </div>
            <ul className={styles.instList}>
              {INSTITUTIONS.map((inst) => (
                <li key={inst.code}>
                  <span className={styles.instCode}>{inst.code}</span>
                  <div>
                    <strong>{inst.name}</strong>
                    <span>{inst.scope}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </main>
  );
}
