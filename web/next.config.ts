import type { NextConfig } from "next";
import { buildSecurityHeaders } from "./src/lib/security/headers";
import { RPC_URL } from "./src/lib/solana/config";

const securityHeaders = buildSecurityHeaders({
  rpcUrl: RPC_URL,
  isDev: process.env.NODE_ENV === "development",
});

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;
