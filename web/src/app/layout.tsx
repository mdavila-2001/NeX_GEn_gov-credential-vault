import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { WalletProvider } from "@/components/wallet/WalletProvider";
import { USE_MOCKS } from "@/lib/solana/config";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f7f9" },
    { media: "(prefers-color-scheme: dark)", color: "#090d16" },
  ],
};

export const metadata: Metadata = {
  title: {
    default: "GovCredential Vault",
    template: "%s · GovCredential Vault",
  },
  description:
    "Credenciales gubernamentales verificables en Solana: huella criptográfica pública, documento cifrado y privado.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body>
        <WalletProvider>
          <SiteHeader mock={USE_MOCKS} />
          <div className="appShellMain">{children}</div>
          <SiteFooter />
        </WalletProvider>
      </body>
    </html>
  );
}
