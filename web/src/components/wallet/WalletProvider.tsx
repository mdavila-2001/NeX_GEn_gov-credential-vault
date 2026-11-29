"use client";

import {
  SelectedWalletAccountContextProvider,
  useSelectedWalletAccount,
  useWalletAccountMessageSigner,
  useWalletAccountTransactionSendingSigner,
} from "@solana/react";
import { createSignableMessage, type TransactionSendingSigner } from "@solana/kit";
import type { UiWallet, UiWalletAccount } from "@wallet-standard/react";
import { Component, createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import type { SignMessageFn } from "@/lib/api/uploadAuth";
import { MOCK_AUTHORITY, USE_MOCKS, VaultError, WALLET_CHAIN } from "@/lib/solana";

const STORAGE_KEY = "gcv:selected-wallet";

/**
 * Persistencia opcional de la wallet elegida: si localStorage no está disponible (modo privado,
 * políticas del navegador) la app sigue funcionando y sólo se pierde el recordatorio de selección.
 */
function withStorage<T>(op: (storage: Storage) => T, fallback: T): T {
  try {
    return op(localStorage);
  } catch {
    return fallback;
  }
}

const stateSync = {
  getSelectedWallet: () => withStorage((s) => s.getItem(STORAGE_KEY), null),
  storeSelectedWallet: (key: string) => withStorage((s) => s.setItem(STORAGE_KEY, key), undefined),
  deleteSelectedWallet: () => withStorage((s) => s.removeItem(STORAGE_KEY), undefined),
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
  /** Firma de mensajes (autoriza la subida del `.enc`); null si la wallet no soporta `solana:signMessage`. */
  signMessage: SignMessageFn | null;
}

const SignerContext = createContext<VaultSignerState>({
  signer: null,
  isMock: false,
  account: undefined,
  signMessage: null,
});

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

interface SignerProps {
  account: UiWalletAccount;
  signer: TransactionSendingSigner;
  children: ReactNode;
}

function SignerValue({
  account,
  signer,
  signMessage,
  children,
}: Readonly<SignerProps & { signMessage: SignMessageFn | null }>) {
  const value = useMemo<VaultSignerState>(
    () => ({ signer, isMock: false, account, signMessage }),
    [signer, account, signMessage],
  );
  return <SignerContext.Provider value={value}>{children}</SignerContext.Provider>;
}

/** Sólo se monta si la wallet expone `solana:signMessage` (el hook lanza si falta la feature). */
function MessageSigningAccount({ account, signer, children }: Readonly<SignerProps>) {
  const messageSigner = useWalletAccountMessageSigner(account);
  const signMessage = useCallback<SignMessageFn>(
    async (message) => {
      const [signed] = await messageSigner.modifyAndSignMessages([createSignableMessage(message)]);
      const signature = signed?.signatures[messageSigner.address];
      if (!signature) throw new VaultError("Unauthorized", "La wallet no devolvió la firma del mensaje");
      return signature;
    },
    [messageSigner],
  );
  return (
    <SignerValue account={account} signer={signer} signMessage={signMessage}>
      {children}
    </SignerValue>
  );
}

function AccountSigner({ account, children }: Readonly<{ account: UiWalletAccount; children: ReactNode }>) {
  const signer = useWalletAccountTransactionSendingSigner(account, WALLET_CHAIN);
  if (account.features.includes("solana:signMessage")) {
    return (
      <MessageSigningAccount account={account} signer={signer}>
        {children}
      </MessageSigningAccount>
    );
  }
  return (
    <SignerValue account={account} signer={signer} signMessage={null}>
      {children}
    </SignerValue>
  );
}

/** Sin wallet compatible: signer mock (sólo con mocks opt-in) o ninguno. Constante: no cambia entre renders. */
const FALLBACK_SIGNER_STATE: VaultSignerState = {
  signer: USE_MOCKS ? mockSigner : null,
  isMock: USE_MOCKS,
  account: undefined,
  signMessage: null,
};

function SignerBridge({ children }: Readonly<{ children: ReactNode }>) {
  const [account] = useSelectedWalletAccount();
  const fallbackNode = <SignerContext.Provider value={FALLBACK_SIGNER_STATE}>{children}</SignerContext.Provider>;

  if (account && supportsDevnetSigning(account)) {
    return (
      <SignerErrorBoundary key={account.address} accountKey={account.address} fallback={fallbackNode}>
        <AccountSigner account={account}>{children}</AccountSigner>
      </SignerErrorBoundary>
    );
  }
  return fallbackNode;
}

export function WalletProvider({ children }: Readonly<{ children: ReactNode }>) {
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
