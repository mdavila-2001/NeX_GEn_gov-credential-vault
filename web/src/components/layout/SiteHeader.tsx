import Link from "next/link";
import { Suspense } from "react";
import { ShieldCheckIcon } from "@/components/ui/Icons";
import { ConnectWalletButton } from "@/components/wallet/ConnectWalletButton";
import { NavLinks } from "./NavLinks";
import { NAV_ITEMS } from "./navItems";
import styles from "./layout.module.css";

function NavFallback() {
  return (
    <nav className={styles.nav} aria-label="Principal">
      {NAV_ITEMS.map((item) => (
        <Link key={item.href} href={item.href}>
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

export function SiteHeader({ mock }: { mock: boolean }) {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link href="/" className={styles.brand}>
          <span className={styles.brandMark} aria-hidden="true">
            <ShieldCheckIcon width={17} height={17} />
          </span>
          <span className={styles.brandName}>GovCredential Vault</span>
          <span className={styles.networkTag}>DEVNET</span>
        </Link>

        <Suspense fallback={<NavFallback />}>
          <NavLinks />
        </Suspense>

        <div className={styles.headerActions}>
          <ConnectWalletButton />
        </div>
      </div>
      {mock && (
        <div className={styles.mockBanner} role="status">
          Modo demostración activo: datos simulados en memoria (sin Solana ni Supabase reales).
        </div>
      )}
    </header>
  );
}
