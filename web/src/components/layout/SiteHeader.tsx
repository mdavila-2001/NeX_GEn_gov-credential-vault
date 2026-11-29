import Link from "next/link";
import { Suspense } from "react";
import { ShieldCheckIcon } from "@/components/ui/Icons";
import { NavLinks } from "./NavLinks";
import { NAV_ITEMS } from "./navItems";
import styles from "./layout.module.css";

function NavFallback() {
  return (
    <nav className={styles.nav} aria-label="Principal">
      <ul className={styles.navList}>
        {NAV_ITEMS.map((item) => (
          <li key={item.href}>
            <Link href={item.href} className={styles.navLink}>
              <span className={styles.navText}>{item.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function SiteHeader({ mock }: { mock: boolean }) {
  return (
    <aside className={styles.sidebar} aria-label="Barra lateral de navegación">
      <a href="#main-content" className={styles.skipLink}>
        Saltar al contenido principal
      </a>

      <div className={styles.sidebarBrandRow}>
        <Link href="/" className={styles.brand}>
          <span className={styles.brandMark} aria-hidden="true">
            <ShieldCheckIcon width={17} height={17} />
          </span>
          <span className={styles.brandStack}>
            <span className={styles.brandName}>GovCredential Vault</span>
            <span className={styles.brandSub}>BOLIVIA · CERTIFICACIÓN</span>
          </span>
        </Link>
      </div>

      <Suspense fallback={<NavFallback />}>
        <NavLinks />
      </Suspense>

      <div className={styles.sidebarMeta}>
        <p className={styles.sidebarMetaTitle}>Especificación activa</p>
        <dl className={styles.sidebarMetaList}>
          <div>
            <dt>Red</dt>
            <dd>{mock ? "Simulador local" : "Solana Devnet"}</dd>
          </div>
          <div>
            <dt>Programa</dt>
            <dd>
              <code>3Z5F…h4ko</code>
            </dd>
          </div>
          <div>
            <dt>Cifrado</dt>
            <dd>
              <code>AES-256-GCM</code>
            </dd>
          </div>
          <div>
            <dt>Privacidad</dt>
            <dd>Zero-PII</dd>
          </div>
        </dl>
      </div>
    </aside>
  );
}
