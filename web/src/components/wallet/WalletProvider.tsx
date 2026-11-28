"use client";

import { SelectedWalletAccountContextProvider, useSelectedWalletAccount, useWalletAccountTransactionSendingSigner } from "@solana/react";
import type { TransactionSendingSigner } from "@solana/kit";
import type { UiWallet, UiWalletAccount } from "@wallet-standard/react";
import { createContext, useContext, type ReactNode } from "react";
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

/** Signer en modo mock sin wallet: sólo expone `address` (el repositorio mock no firma). */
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

function AccountSigner({ account, children }: { account: UiWalletAccount; children: ReactNode }) {
  const signer = useWalletAccountTransactionSendingSigner(account, WALLET_CHAIN);
  return <SignerContext.Provider value={{ signer, isMock: false, account }}>{children}</SignerContext.Provider>;
}

function SignerBridge({ children }: { children: ReactNode }) {
  const [account] = useSelectedWalletAccount();
  if (account) return <AccountSigner account={account}>{children}</AccountSigner>;
  const value: VaultSignerState = USE_MOCKS
    ? { signer: mockSigner, isMock: true, account: undefined }
    : { signer: null, isMock: false, account: undefined };
  return <SignerContext.Provider value={value}>{children}</SignerContext.Provider>;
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
