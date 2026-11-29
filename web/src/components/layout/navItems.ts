export type NavGroup = "general" | "ciudadania" | "institucional";

export interface NavItem {
  href: "/" | "/verificar" | "/boveda" | "/emitir" | "/panel";
  label: string;
  code: string;
  group: NavGroup;
  badge?: string;
  contextTitle: string;
  contextTag: string;
}

export const NAV_ITEMS: readonly NavItem[] = [
  {
    href: "/",
    label: "Resumen del protocolo",
    code: "00",
    group: "general",
    contextTitle: "Arquitectura Zero-PII",
    contextTag: "Solana Devnet",
  },
  {
    href: "/verificar",
    label: "Verificar documento",
    code: "01",
    group: "ciudadania",
    badge: "Público",
    contextTitle: "Verificador Criptográfico Público",
    contextTag: "SHA-256 local · Sin wallet",
  },
  {
    href: "/boveda",
    label: "Mi bóveda",
    code: "02",
    group: "ciudadania",
    badge: "Local",
    contextTitle: "Bóveda Documental Ciudadana",
    contextTag: "AES-256-GCM · Fragmento #k",
  },
  {
    href: "/emitir",
    label: "Emitir credencial",
    code: "03",
    group: "institucional",
    badge: "Firma",
    contextTitle: "Emisión Institucional de Credenciales",
    contextTag: "PDA + Respaldo .enc",
  },
  {
    href: "/panel",
    label: "Panel institucional",
    code: "04",
    group: "institucional",
    badge: "Auditoría",
    contextTitle: "Registro y Revocación Institucional",
    contextTag: "Índice memcmp offset 40",
  },
];

export const NAV_GROUP_LABELS: Record<NavGroup, string> = {
  general: "Sistema",
  ciudadania: "Verificación y Ciudadanía",
  institucional: "Operación Institucional",
};

export function resolveNavContext(pathname: string): NavItem {
  if (pathname === "/") return NAV_ITEMS[0];
  return (
    NAV_ITEMS.find((item) => item.href !== "/" && (pathname === item.href || pathname.startsWith(`${item.href}/`))) ??
    NAV_ITEMS[0]
  );
}
