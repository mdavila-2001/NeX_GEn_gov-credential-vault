import Link from "next/link";
import { ShieldCheckIcon } from "@/components/ui/Icons";
import styles from "./layout.module.css";

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.footerInner}>
        <div className={styles.footerBrand}>
          <ShieldCheckIcon width={16} height={16} />
          <span>GovCredential Vault · Infraestructura Zero-PII para credenciales verificables</span>
        </div>
        <div className={styles.footerMeta}>
          <span className={styles.techPill}>Solana Devnet</span>
          <span className={styles.techPill}>SHA-256 · AES-256-GCM</span>
          <Link href="/verificar" className={styles.footerLink}>
            Verificador público
          </Link>
          <Link href="/boveda" className={styles.footerLink}>
            Bóveda ciudadana
          </Link>
        </div>
      </div>
    </footer>
  );
}
