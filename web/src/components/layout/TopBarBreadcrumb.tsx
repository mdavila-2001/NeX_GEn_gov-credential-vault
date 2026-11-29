"use client";

import { usePathname } from "next/navigation";
import { resolveNavContext } from "./navItems";
import styles from "./layout.module.css";

export function TopBarBreadcrumb() {
  const pathname = usePathname();
  const ctx = resolveNavContext(pathname);

  return (
    <div className={styles.topBarTitleGroup}>
      <span className={styles.topBarModule}>{ctx.contextTitle}</span>
      <span className={styles.topBarTag}>{ctx.contextTag}</span>
    </div>
  );
}
