"use client";

import { useEffect, useState } from "react";
import { linkCount, recentPayments } from "@/lib/rillo";
import { usdc } from "@/lib/format";
import { RILLO_CONTRACT, STELLAR } from "@/lib/config";

/** Numbers read from the contract when the page opens, not typed in. */
export function LiveStats() {
  const [s, setS] = useState<{ links: number; payments: number; volume: bigint } | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    Promise.all([linkCount(), recentPayments().catch(() => [])])
      .then(([links, pays]) =>
        setS({ links, payments: pays.length, volume: pays.reduce((a, p) => a + p.gross, 0n) }),
      )
      .catch(() => setErr(true));
  }, []);

  const cell = (label: string, value: string | null) => (
    <div className="flex flex-col gap-1">
      <span className="tnum text-[28px] font-light tracking-[-0.02em] text-foam">{value ?? "–"}</span>
      <span className="text-[14px] text-stone">{label}</span>
    </div>
  );

  return (
    <section aria-label="Live numbers from the contract" className="border-y border-white/[0.07]">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-8 px-6 py-8 md:grid-cols-4">
        {cell("payment links on Stellar testnet", s ? String(s.links) : null)}
        {cell("payments in the last 7 days", s ? String(s.payments) : null)}
        {cell("USDC paid through Rillo, 7 days", s ? usdc(s.volume) : null)}
        <div className="flex flex-col gap-1">
          <a
            href={`${STELLAR.explorer}/contract/${RILLO_CONTRACT}`}
            target="_blank"
            rel="noreferrer"
            className="font-mono text-[15px] text-glacier underline decoration-glacier/30 underline-offset-4 hover:decoration-glacier"
          >
            {RILLO_CONTRACT.slice(0, 8)}…{RILLO_CONTRACT.slice(-4)}
          </a>
          <span className="text-[14px] text-stone">
            {err ? "couldn't reach the network just now" : "read live from this contract"}
          </span>
        </div>
      </div>
    </section>
  );
}
