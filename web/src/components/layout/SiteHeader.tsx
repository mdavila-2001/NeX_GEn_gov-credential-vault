import Link from "next/link";
import { ConnectWalletButton } from "@/components/wallet/ConnectWalletButton";
import styles from "./layout.module.css";

const NAV = [
  { href: "/verificar", label: "Verificar" },
  { href: "/emitir", label: "Emitir" },
  { href: "/panel", label: "Panel institucional" },
  { href: "/boveda", label: "Mi bóveda" },
];

export function SiteHeader({ mock }: { mock: boolean }) {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link href="/" className={styles.brand}>
          GovCredential Vault
        </Link>
        <nav className={styles.nav}>
          {NAV.map((n) => (
            <Link key={n.href} href={n.href}>
              {n.label}
            </Link>
          ))}
        </nav>
        <ConnectWalletButton />
      </div>
      {mock && <div className={styles.mockBanner}>Modo demostración: datos simulados (sin Solana ni Supabase reales).</div>}
    </header>
  );
}
