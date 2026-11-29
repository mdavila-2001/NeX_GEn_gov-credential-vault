import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteTopBar } from "@/components/layout/SiteTopBar";
import { WalletProvider } from "@/components/wallet/WalletProvider";
import { USE_MOCKS } from "@/lib/solana/config";
import "./globals.css";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  display: "swap",
});

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#F8F8FA",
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
    <html lang="es" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body>
        <WalletProvider>
          <div className="appShell">
            <SiteHeader mock={USE_MOCKS} />
            <div className="appWorkspace">
              <SiteTopBar mock={USE_MOCKS} />
              <div id="main-content" className="appMainSlot">
                {children}
              </div>
              <SiteFooter />
            </div>
          </div>
        </WalletProvider>
      </body>
    </html>
  );
}
