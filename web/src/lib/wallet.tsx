"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Networks } from "@creit.tech/stellar-wallets-kit/types";
import { STELLAR } from "./config";
import { setStored, useStored } from "./client";
import { submit } from "./rillo";

type WalletCtx = {
  address: string | null;
  connecting: boolean;
  connect: () => Promise<string | null>;
  disconnect: () => Promise<void>;
  /** Signs a prepared transaction XDR with the connected wallet and submits it. */
  signAndSend: (xdr: string) => Promise<{ hash: string; returnValue?: unknown }>;
};

const Ctx = createContext<WalletCtx | null>(null);

let kitPromise: Promise<typeof import("@creit.tech/stellar-wallets-kit/sdk").StellarWalletsKit> | null = null;

/** Loads Stellar Wallets Kit only in the browser, once. */
function kit() {
  if (!kitPromise) {
    kitPromise = (async () => {
      const [{ StellarWalletsKit }, { defaultModules }] = await Promise.all([
        import("@creit.tech/stellar-wallets-kit/sdk"),
        import("@creit.tech/stellar-wallets-kit/modules/utils"),
      ]);
      StellarWalletsKit.init({
        modules: defaultModules(),
        network: STELLAR.passphrase as Networks,
        theme: {
          background: "#12232c",
          "background-secondary": "#0f1d24",
          "foreground-strong": "#f2f6f7",
          foreground: "#dde6e9",
          "foreground-secondary": "#8b9ba5",
          primary: "#5cd6ea",
          "primary-foreground": "#0f1d24",
          transparent: "rgba(0,0,0,0)",
          lighter: "#1b313c",
          light: "#203845",
          "light-gray": "#2b4654",
          gray: "#8b9ba5",
          danger: "#ff7a7a",
          border: "rgba(232,238,240,0.12)",
          shadow: "0 24px 60px rgba(0,0,0,0.45)",
          "border-radius": "18px",
          "font-family": "var(--font-onest), system-ui, sans-serif",
        },
      });
      return StellarWalletsKit;
    })();
  }
  return kitPromise;
}

const KEY = "rillo:address";

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const address = useStored(KEY);
  const [connecting, setConnecting] = useState(false);

  useEffect(() => {
    // Referral links look like /?ref=G…; remember who sent this visitor.
    const ref = new URLSearchParams(location.search).get("ref");
    if (ref && /^G[A-Z2-7]{55}$/.test(ref)) localStorage.setItem("rillo:ref", ref);
  }, []);

  const connect = useCallback(async () => {
    setConnecting(true);
    try {
      const k = await kit();
      const { address } = await k.authModal();
      setStored(KEY, address);
      return address;
    } catch {
      return null;
    } finally {
      setConnecting(false);
    }
  }, []);

  const disconnect = useCallback(async () => {
    try {
      await (await kit()).disconnect();
    } catch {
      /* already gone */
    }
    setStored(KEY, null);
  }, []);

  const signAndSend = useCallback(
    async (txXdr: string) => {
      const k = await kit();
      let addr = address;
      try {
        addr = (await k.getAddress()).address;
      } catch {
        addr = await connect();
      }
      if (!addr) throw new Error("Connect a Stellar wallet first.");
      const { signedTxXdr } = await k.signTransaction(txXdr, {
        networkPassphrase: STELLAR.passphrase,
        address: addr,
      });
      return submit(signedTxXdr);
    },
    [address, connect],
  );

  const value = useMemo(
    () => ({ address, connecting, connect, disconnect, signAndSend }),
    [address, connecting, connect, disconnect, signAndSend],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useWallet(): WalletCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error("useWallet must be used inside WalletProvider");
  return v;
}
