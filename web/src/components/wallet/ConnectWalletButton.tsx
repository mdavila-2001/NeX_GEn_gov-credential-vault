"use client";

import { useSelectedWalletAccount } from "@solana/react";
import { useConnect, useDisconnect, type UiWallet } from "@wallet-standard/react";
import { useState } from "react";
import { USE_MOCKS } from "@/lib/solana";
import styles from "./wallet.module.css";

const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

function WalletOption({ wallet, onDone }: { wallet: UiWallet; onDone: () => void }) {
  const [isConnecting, connect] = useConnect(wallet);
  const [, setSelected] = useSelectedWalletAccount();
  return (
    <button
      className={styles.option}
      disabled={isConnecting}
      onClick={async () => {
        try {
          const accounts = await connect();
          if (accounts[0]) setSelected(accounts[0]);
        } finally {
          onDone();
        }
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {wallet.icon && <img src={wallet.icon} alt="" width={20} height={20} />}
      {wallet.name}
    </button>
  );
}

function DisconnectButton({ wallet }: { wallet: UiWallet }) {
  const [isDisconnecting, disconnect] = useDisconnect(wallet);
  const [account, setSelected] = useSelectedWalletAccount();
  return (
    <button
      className={styles.button}
      disabled={isDisconnecting}
      title="Desconectar"
      onClick={async () => {
        await disconnect();
        setSelected(undefined);
      }}
    >
      {account ? short(account.address) : "…"} ✕
    </button>
  );
}

export function ConnectWalletButton() {
  const [account, , wallets] = useSelectedWalletAccount();
  const [open, setOpen] = useState(false);

  if (account) {
    const wallet = wallets.find((w) => w.accounts.some((a) => a.address === account.address));
    return wallet ? <DisconnectButton wallet={wallet} /> : <span className={styles.button}>{short(account.address)}</span>;
  }

  return (
    <div className={styles.wrapper}>
      <button className={styles.button} onClick={() => setOpen((o) => !o)}>
        Conectar wallet{USE_MOCKS ? " (mock activo)" : ""}
      </button>
      {open && (
        <div className={styles.menu} role="menu">
          {wallets.length === 0 ? (
            <p className={styles.empty}>No se detectó ninguna wallet Solana (Phantom, Solflare, Backpack…).</p>
          ) : (
            wallets.map((w) => <WalletOption key={w.name} wallet={w} onDone={() => setOpen(false)} />)
          )}
        </div>
      )}
    </div>
  );
}
