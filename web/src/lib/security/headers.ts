/**
 * Cabeceras de seguridad globales (M-02), aplicadas desde `next.config.ts` a todas las rutas.
 *
 * CSP sin nonce: las páginas son estáticas y el proyecto usa Cache Components / Partial Prerendering,
 * incompatibles con nonces (node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md,
 * "Without Nonces"). Por eso `script-src` mantiene `'unsafe-inline'` para los scripts de hidratación.
 */
export interface SecurityHeaderOptions {
  /** Endpoint JSON-RPC de Solana que el navegador consulta directamente. */
  rpcUrl: string;
  isDev: boolean;
}

export interface HeaderEntry {
  key: string;
  value: string;
}

export function buildContentSecurityPolicy({ rpcUrl, isDev }: SecurityHeaderOptions): string {
  const rpcOrigin = new URL(rpcUrl).origin;
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", ...(isDev ? ["'unsafe-eval'"] : [])],
    "style-src": ["'self'", "'unsafe-inline'"],
    // QR (data:) e íconos de wallets Wallet Standard (data:); blob: por la vista previa del PDF.
    "img-src": ["'self'", "data:", "blob:"],
    "font-src": ["'self'"],
    // Lecturas on-chain desde el navegador + API propia; en desarrollo, el websocket de HMR.
    "connect-src": ["'self'", rpcOrigin, ...(isDev ? ["ws:"] : [])],
    // La bóveda muestra el PDF descifrado en un <iframe> con URL blob: (nunca sale del dispositivo).
    "frame-src": ["'self'", "blob:"],
    // El visor PDF del navegador hereda esta política en el documento blob:.
    "object-src": ["'self'", "blob:"],
    "worker-src": ["'self'", "blob:"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  const policy = Object.entries(directives).map(([name, sources]) => `${name} ${sources.join(" ")}`);
  // En desarrollo (y con localnet http://127.0.0.1) forzar https rompería el RPC local.
  if (!isDev) policy.push("upgrade-insecure-requests");
  return policy.join("; ");
}

export function buildSecurityHeaders(options: SecurityHeaderOptions): HeaderEntry[] {
  const headers: HeaderEntry[] = [
    { key: "Content-Security-Policy", value: buildContentSecurityPolicy(options) },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    // Defensa en profundidad para el enlace de bóveda: ninguna navegación saliente lleva Referer.
    { key: "Referrer-Policy", value: "no-referrer" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
    // Permite ventanas emergentes de wallets que dependen de `window.opener`.
    { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  ];
  if (!options.isDev) {
    headers.push({ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" });
  }
  return headers;
}
