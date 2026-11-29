"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BuildingColumnsIcon,
  FileSearchIcon,
  FileStampIcon,
  HomeGridIcon,
  LockVaultIcon,
} from "@/components/ui/Icons";
import { NAV_GROUP_LABELS, NAV_ITEMS, type NavGroup, type NavItem } from "./navItems";
import styles from "./layout.module.css";

const ICONS: Record<NavItem["href"], typeof HomeGridIcon> = {
  "/": HomeGridIcon,
  "/verificar": FileSearchIcon,
  "/boveda": LockVaultIcon,
  "/emitir": FileStampIcon,
  "/panel": BuildingColumnsIcon,
};

const GROUPS: readonly NavGroup[] = ["general", "ciudadania", "institucional"];

export function NavLinks() {
  const pathname = usePathname();

  return (
    <nav className={styles.nav} aria-label="Principal">
      {GROUPS.map((group) => {
        const items = NAV_ITEMS.filter((item) => item.group === group);
        return (
          <div key={group} className={styles.navGroup}>
            <p className={styles.navGroupLabel}>{NAV_GROUP_LABELS[group]}</p>
            <ul className={styles.navList}>
              {items.map((item) => {
                const Icon = ICONS[item.href];
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className={styles.navLink}
                      aria-current={active ? "page" : undefined}
                    >
                      <Icon width={16} height={16} className={styles.navIcon} />
                      <span className={styles.navText}>{item.label}</span>
                      {item.badge && <span className={styles.navBadge}>{item.badge}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}
