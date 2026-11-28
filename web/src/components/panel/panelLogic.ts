/** Lógica pura del panel institucional (filtros, contadores, formato). Sin React ni red. */
import { CredentialStatus, CredentialType, type CredentialRecord } from "@/types/credential";

export type StatusFilter = "all" | "active" | "revoked";
export type TypeFilter = "all" | CredentialType;

export interface PanelFilters {
  status: StatusFilter;
  type: TypeFilter;
  /** Texto libre: fragmento de huella hex (se ignoran espacios y mayúsculas). */
  query: string;
}

export const DEFAULT_FILTERS: PanelFilters = { status: "all", type: "all", query: "" };

export interface PanelCounts {
  total: number;
  active: number;
  revoked: number;
}

export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function hexToBytes(hex: string): Uint8Array {
  if (!/^[0-9a-f]*$/i.test(hex) || hex.length % 2 !== 0) throw new Error("Hex inválido");
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

/** `a1b2c3d4…89abcdef`. Devuelve el hex completo si ya es corto. */
export function abbreviateHash(hex: string, head = 8, tail = 8): string {
  return hex.length <= head + tail + 1 ? hex : `${hex.slice(0, head)}…${hex.slice(-tail)}`;
}

export function countCredentials(records: readonly CredentialRecord[]): PanelCounts {
  let active = 0;
  let revoked = 0;
  for (const r of records) {
    if (r.account.status === CredentialStatus.Revoked) revoked++;
    else active++;
  }
  return { total: records.length, active, revoked };
}

export function filterCredentials(records: readonly CredentialRecord[], filters: PanelFilters): CredentialRecord[] {
  const q = filters.query.replace(/\s+/g, "").toLowerCase();
  return records.filter((r) => {
    const { status, credentialType, docHash } = r.account;
    if (filters.status === "active" && status !== CredentialStatus.Active) return false;
    if (filters.status === "revoked" && status !== CredentialStatus.Revoked) return false;
    if (filters.type !== "all" && credentialType !== filters.type) return false;
    if (q && !toHex(docHash).includes(q)) return false;
    return true;
  });
}

/** Unix segundos (bigint) → fecha local legible; "—" si es 0. */
export function formatUnixDate(secs: bigint, locale = "es-BO"): string {
  if (secs <= 0n) return "—";
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(Number(secs) * 1000));
}

/** Mensaje en español para un error del repositorio. */
export function describeRevokeError(err: unknown): string {
  const code = typeof err === "object" && err !== null && "code" in err ? String((err as { code: unknown }).code) : "";
  switch (code) {
    case "Unauthorized":
      return "Esta wallet no es la institución emisora de la credencial; no puede revocarla.";
    case "AlreadyRevoked":
      return "La credencial ya había sido revocada.";
    case "NotFound":
      return "No se encontró la credencial en la cadena.";
    case "IssuerInactive":
      return "La institución está suspendida y no puede realizar esta operación.";
    case "IssuerNotRegistered":
      return "La institución no está registrada en el protocolo.";
    case "NotImplemented":
      return "Esta operación aún no está disponible en modo real (pendiente de integración con el programa).";
    default: {
      const msg = err instanceof Error ? err.message : "";
      if (/reject|denied|cancel/i.test(msg)) {
        return "Cancelaste la firma en la wallet. No se revocó nada.";
      }
      return msg ? `No se pudo completar la operación: ${msg}` : "No se pudo completar la operación. Inténtalo de nuevo.";
    }
  }
}
