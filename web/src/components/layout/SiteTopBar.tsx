import { Suspense } from "react";
import { ConnectWalletButton } from "@/components/wallet/ConnectWalletButton";
import { TopBarBreadcrumb } from "./TopBarBreadcrumb";
import styles from "./layout.module.css";

function BreadcrumbFallback() {
  return (
    <div className={styles.topBarTitleGroup}>
      <span className={styles.topBarModule}>GovCredential Vault</span>
      <span className={styles.topBarTag}>Solana Devnet</span>
    </div>
  );
}

export function SiteTopBar({ mock }: { mock: boolean }) {
  return (
    <header className={styles.topBarWrapper}>
      <div className={styles.topBar}>
        <Suspense fallback={<BreadcrumbFallback />}>
          <TopBarBreadcrumb />
        </Suspense>

        <div className={styles.topBarActions}>
          <span className={styles.clusterPill}>
            <span className={styles.clusterDot} aria-hidden="true" />
            <span>{mock ? "MOCK" : "DEVNET"}</span>
          </span>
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
