"use client";

import {
  SelectedWalletAccountContextProvider,
  useSelectedWalletAccount,
  useWalletAccountTransactionSendingSigner,
} from "@solana/react";
import type { TransactionSendingSigner } from "@solana/kit";
import type { UiWallet, UiWalletAccount } from "@wallet-standard/react";
import { Component, createContext, useContext, type ReactNode } from "react";
import { MOCK_AUTHORITY, USE_MOCKS, WALLET_CHAIN } from "@/lib/solana";

const STORAGE_KEY = "gcv:selected-wallet";

const stateSync = {
  getSelectedWallet: () => {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  },
  storeSelectedWallet: (key: string) => {
    try {
      localStorage.setItem(STORAGE_KEY, key);
    } catch {}
  },
  deleteSelectedWallet: () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
  },
};

const filterWallets = (w: UiWallet) => w.chains.some((c) => c.startsWith("solana:"));

const mockSigner: TransactionSendingSigner = {
  address: MOCK_AUTHORITY,
  signAndSendTransactions: async () => {
    throw new Error("Signer mock: no envía transacciones reales");
  },
};

export interface VaultSignerState {
  signer: TransactionSendingSigner | null;
  /** true si es el signer mock (sin wallet real). */
  isMock: boolean;
  account: UiWalletAccount | undefined;
}

const SignerContext = createContext<VaultSignerState>({ signer: null, isMock: false, account: undefined });

function supportsDevnetSigning(account: UiWalletAccount): boolean {
  return (
    account.chains.includes(WALLET_CHAIN) &&
    account.features.includes("solana:signAndSendTransaction")
  );
}

class SignerErrorBoundary extends Component<
  { accountKey: string; fallback: ReactNode; children: ReactNode },
  { failedKey: string | null }
> {
  state: { failedKey: string | null } = { failedKey: null };

  static getDerivedStateFromError(): { failedKey: string | null } {
    return { failedKey: "error" };
  }

  componentDidCatch() {
    stateSync.deleteSelectedWallet();
  }

  render() {
    if (this.state.failedKey !== null) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function AccountSigner({ account, children }: { account: UiWalletAccount; children: ReactNode }) {
  const signer = useWalletAccountTransactionSendingSigner(account, WALLET_CHAIN);
  return <SignerContext.Provider value={{ signer, isMock: false, account }}>{children}</SignerContext.Provider>;
}

function SignerBridge({ children }: { children: ReactNode }) {
  const [account] = useSelectedWalletAccount();
  const fallbackValue: VaultSignerState = USE_MOCKS
    ? { signer: mockSigner, isMock: true, account: undefined }
    : { signer: null, isMock: false, account: undefined };
  const fallbackNode = <SignerContext.Provider value={fallbackValue}>{children}</SignerContext.Provider>;

  if (account && supportsDevnetSigning(account)) {
    return (
      <SignerErrorBoundary key={account.address} accountKey={account.address} fallback={fallbackNode}>
        <AccountSigner account={account}>{children}</AccountSigner>
      </SignerErrorBoundary>
    );
  }
  return fallbackNode;
}

export function WalletProvider({ children }: { children: ReactNode }) {
  return (
    <SelectedWalletAccountContextProvider filterWallets={filterWallets} stateSync={stateSync}>
      <SignerBridge>{children}</SignerBridge>
    </SelectedWalletAccountContextProvider>
  );
}

/**
 * Signer activo para firmar `issue_credential` / `revoke_credential`.
 * Con wallet conectada: la wallet. Sin wallet y en modo mock: signer mock (MOCK_AUTHORITY).
 */
export function useVaultSigner(): VaultSignerState {
  return useContext(SignerContext);
}
