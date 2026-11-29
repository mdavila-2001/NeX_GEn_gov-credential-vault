"use client";

import { useSelectedWalletAccount } from "@solana/react";
import { useConnect, useDisconnect, type UiWallet } from "@wallet-standard/react";
import { useEffect, useRef, useState } from "react";
import { WalletIcon } from "@/components/ui/Icons";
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
      {wallet.icon && <img src={wallet.icon} alt="" width={18} height={18} />}
      <span>{wallet.name}</span>
    </button>
  );
}

function StandardDisconnectButton({ wallet, address }: { wallet: UiWallet; address: string }) {
  const [isDisconnecting, disconnect] = useDisconnect(wallet);
  const [, setSelected] = useSelectedWalletAccount();
  return (
    <button
      className={`${styles.button} ${styles.connected}`}
      disabled={isDisconnecting}
      title="Desconectar wallet"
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
      <span className={styles.liveDot} aria-hidden="true" />
      <code className={styles.addr}>{short(address)}</code>
      <span className={styles.disconnectTag} aria-hidden="true">
        ×
      </span>
    </button>
  );
}

function DisconnectButton({ wallet, address }: { wallet: UiWallet; address: string }) {
  const [, setSelected] = useSelectedWalletAccount();
  if (wallet.features.includes("standard:disconnect")) {
    return <StandardDisconnectButton wallet={wallet} address={address} />;
  }
  return (
    <button
      className={`${styles.button} ${styles.connected}`}
      title="Desconectar wallet"
      onClick={() => setSelected(undefined)}
    >
      <span className={styles.liveDot} aria-hidden="true" />
      <code className={styles.addr}>{short(address)}</code>
      <span className={styles.disconnectTag} aria-hidden="true">
        ×
      </span>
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
      <span className={`${styles.button} ${styles.connected}`}>
        <span className={styles.liveDot} aria-hidden="true" />
        <code className={styles.addr}>{short(account.address)}</code>
      </span>
    );
  }

  return (
    <div className={styles.wrapper} ref={wrapperRef}>
      <button className={styles.button} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <WalletIcon width={15} height={15} />
        <span>Conectar wallet{USE_MOCKS ? " (mock)" : ""}</span>
      </button>
      {open && (
        <div className={styles.menu} role="menu">
          {wallets.length === 0 ? (
            <div className={styles.emptyBox}>
              <p className={styles.empty}>No se detectó ninguna wallet Solana (Phantom, Solflare, Backpack…).</p>
              <p className={styles.emptyNote}>
                Verificar documentos y abrir tu bóveda ciudadana no requieren wallet. Sólo las instituciones emisoras
                firman con Phantom o Solflare en Devnet.
              </p>
            </div>
          ) : (
            wallets.map((w) => <WalletOption key={w.name} wallet={w} onDone={() => setOpen(false)} />)
          )}
        </div>
      )}
    </div>
  );
}
