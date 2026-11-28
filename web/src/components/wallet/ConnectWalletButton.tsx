"use client";

import { useSelectedWalletAccount } from "@solana/react";
import { useConnect, useDisconnect, type UiWallet } from "@wallet-standard/react";
import { useEffect, useRef, useState } from "react";
import { USE_MOCKS } from "@/lib/solana";
import styles from "./wallet.module.css";

const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

function WalletOption({ wallet, onDone }: { wallet: UiWallet; onDone: () => void }) {
  const [isConnecting, connect] = useConnect(wallet);
  const [, setSelected] = useSelectedWalletAccount();
  return (
    <button
      role="menuitem"
      className={styles.option}
      disabled={isConnecting}
      onClick={async () => {
        try {
          const accounts = await connect();
          if (accounts[0]) setSelected(accounts[0]);
        } catch {
          // El usuario canceló o la extensión rechazó la conexión.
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

function StandardDisconnectButton({ wallet, address }: { wallet: UiWallet; address: string }) {
  const [isDisconnecting, disconnect] = useDisconnect(wallet);
  const [, setSelected] = useSelectedWalletAccount();
  return (
    <button
      className={styles.button}
      disabled={isDisconnecting}
      title="Desconectar"
      onClick={async () => {
        try {
          await disconnect();
        } catch {
          // Algunos adaptadores no completan standard:disconnect; limpiamos la selección local igual.
        } finally {
          setSelected(undefined);
        }
      }}
    >
      {short(address)} ✕
    </button>
  );
}

function DisconnectButton({ wallet, address }: { wallet: UiWallet; address: string }) {
  const [, setSelected] = useSelectedWalletAccount();
  if (wallet.features.includes("standard:disconnect")) {
    return <StandardDisconnectButton wallet={wallet} address={address} />;
  }
  return (
    <button className={styles.button} title="Desconectar" onClick={() => setSelected(undefined)}>
      {short(address)} ✕
    </button>
  );
}

export function ConnectWalletButton() {
  const [account, , wallets] = useSelectedWalletAccount();
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (account) {
    const wallet = wallets.find((w) => w.accounts.some((a) => a.address === account.address));
    return wallet ? (
      <DisconnectButton wallet={wallet} address={account.address} />
    ) : (
      <span className={styles.button}>{short(account.address)}</span>
    );
  }

  return (
    <div className={styles.wrapper} ref={wrapperRef}>
      <button className={styles.button} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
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
