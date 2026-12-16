"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Notice, TxLink } from "@/components/ui";
import { DOMAIN_NAMES } from "@/lib/config";
import { short, usdc } from "@/lib/format";
import { explainError, getLink, getSeller, paymentInTx, type Link as RLink, type Payment } from "@/lib/rillo";

/** A receipt read from the chain itself: if this page shows it, the ledger has it. */
export function Receipt({ hash }: { hash: string }) {
  const [p, setP] = useState<(Payment & { ledger: number }) | null | undefined>(undefined);
  const [link, setLink] = useState<RLink | null>(null);
  const [handle, setHandle] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    let tries = 0;
    const load = async () => {
      try {
        const pay = await paymentInTx(hash);
        if (!pay && tries++ < 5) return void setTimeout(load, 2000);
        setP(pay);
        if (pay) {
          setLink(await getLink(pay.linkId));
          setHandle((await getSeller(pay.seller))?.handle ?? "");
        }
      } catch (e) {
        setErr(explainError(e));
      }
    };
    load();
  }, [hash]);

  if (err) return <Notice tone="error">{err}</Notice>;
  if (p === undefined) return <div className="h-[460px] animate-pulse rounded-[28px] bg-white/[0.04]" />;
  if (p === null)
    return (
      <div className="rounded-[28px] bg-deep p-8">
        <h1 className="text-[26px] font-light">No Rillo payment in this transaction.</h1>
        <p className="mt-3 leading-relaxed text-stone">
          It may still be confirming, or it&apos;s older than the network keeps for quick lookups (about a week). It can
          always be checked on the explorer: <TxLink hash={hash} />
        </p>
      </div>
    );

  const from = DOMAIN_NAMES[p.source] ?? `domain ${p.source}`;
  return (
    <article className="animate-rise overflow-hidden rounded-[28px] bg-foam text-riverbed">
      <div className="p-7">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-signal px-3 py-1 text-[13px] font-medium">
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
              <path d="M2.5 6.2 5 8.5l4.5-5" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" />
            </svg>
            Paid
          </span>
          <span className="text-[14px] text-slate">
            {new Date(p.ledgerClosedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
          </span>
        </div>
        <p className="tnum mt-8 text-[48px] leading-none font-light tracking-[-0.03em]">
          {usdc(p.gross)} <span className="text-[18px] font-normal text-slate">USDC</span>
        </p>
        <p className="mt-3 text-[17px]">
          {link ? link.title : `Link #${p.linkId}`}
          {handle && (
            <>
              {" "}
              <span className="text-slate">to</span>{" "}
              <Link href={`/@${handle}`} className="underline decoration-riverbed/20 underline-offset-4">
                @{handle}
              </Link>
            </>
          )}
        </p>
      </div>
      <dl className="tnum grid grid-cols-[1fr_auto] gap-y-2.5 border-t border-dashed border-riverbed/15 p-7 text-[15px]">
        <dt className="text-slate">Paid from</dt>
        <dd>{from}</dd>
        {p.payer && (
          <>
            <dt className="text-slate">Payer</dt>
            <dd className="font-mono text-[13px]">{short(p.payer, 6)}</dd>
          </>
        )}
        <dt className="text-slate">Seller received</dt>
        <dd className="font-medium">{usdc(p.net, { exact: true })}</dd>
        <dt className="text-slate">Rillo fee</dt>
        <dd>{usdc(p.fee - p.referral, { exact: true })}</dd>
        {p.referral > 0n && (
          <>
            <dt className="text-slate">Referrer</dt>
            <dd>{usdc(p.referral, { exact: true })}</dd>
          </>
        )}
        <dt className="text-slate">Stellar ledger</dt>
        <dd>{p.ledger.toLocaleString("en-US")}</dd>
      </dl>
      <div className="flex items-center justify-between bg-riverbed px-7 py-4 text-[14px] text-stone">
        <span>Check it yourself</span>
        <TxLink hash={p.txHash} />
      </div>
    </article>
  );
}
