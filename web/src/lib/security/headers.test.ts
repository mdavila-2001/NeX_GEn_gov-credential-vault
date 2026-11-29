import { describe, expect, it } from "vitest";
import nextConfig from "../../../next.config";
import { buildContentSecurityPolicy, buildSecurityHeaders } from "./headers";

const PROD = { rpcUrl: "https://api.devnet.solana.com/", isDev: false };

const directive = (csp: string, name: string) =>
  csp
    .split("; ")
    .find((d) => d.startsWith(`${name} `))
    ?.split(" ")
    .slice(1);

describe("buildContentSecurityPolicy (M-02)", () => {
  it("Given producción, Then bloquea framing, eval y orígenes de conexión no declarados", () => {
    const csp = buildContentSecurityPolicy(PROD);

    expect(directive(csp, "frame-ancestors")).toEqual(["'none'"]);
    expect(directive(csp, "default-src")).toEqual(["'self'"]);
    expect(directive(csp, "script-src")).not.toContain("'unsafe-eval'");
    expect(directive(csp, "connect-src")).toEqual(["'self'", "https://api.devnet.solana.com"]);
    expect(directive(csp, "base-uri")).toEqual(["'self'"]);
    expect(directive(csp, "form-action")).toEqual(["'self'"]);
    expect(csp).toContain("upgrade-insecure-requests");
  });

  it("Given la bóveda, Then permite el PDF descifrado en iframe blob: y el QR data:", () => {
    const csp = buildContentSecurityPolicy(PROD);
    expect(directive(csp, "frame-src")).toContain("blob:");
    expect(directive(csp, "img-src")).toEqual(expect.arrayContaining(["data:", "blob:"]));
  });

  it("Given desarrollo con localnet http, Then añade eval/HMR y no fuerza https", () => {
    const csp = buildContentSecurityPolicy({ rpcUrl: "http://127.0.0.1:8899", isDev: true });
    expect(directive(csp, "script-src")).toContain("'unsafe-eval'");
    expect(directive(csp, "connect-src")).toEqual(["'self'", "http://127.0.0.1:8899", "ws:"]);
    expect(csp).not.toContain("upgrade-insecure-requests");
  });
});

describe("buildSecurityHeaders (M-02)", () => {
  it("Given producción, Then incluye anti-clickjacking, nosniff, no-referrer y HSTS", () => {
    const headers = Object.fromEntries(buildSecurityHeaders(PROD).map((h) => [h.key, h.value]));
    expect(headers).toMatchObject({
      "X-Frame-Options": "DENY",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Strict-Transport-Security": "max-age=63072000; includeSubDomains",
    });
    expect(headers["Permissions-Policy"]).toContain("camera=()");
  });

  it("Given desarrollo, Then no envía HSTS a localhost", () => {
    const keys = buildSecurityHeaders({ ...PROD, isDev: true }).map((h) => h.key);
    expect(keys).not.toContain("Strict-Transport-Security");
  });

  it("Given next.config, Then aplica las cabeceras a todas las rutas", async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    expect(rules).toHaveLength(1);
    expect(rules[0].source).toBe("/(.*)");
    expect(rules[0].headers.map((h) => h.key)).toEqual(
      expect.arrayContaining(["Content-Security-Policy", "X-Frame-Options", "Referrer-Policy"]),
    );
  });
});
