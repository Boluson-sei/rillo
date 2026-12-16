"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Notice } from "@/components/ui";
import { KIND_LABEL, short, usdc } from "@/lib/format";
import { byHandle, explainError, getSeller, linksOf, type Link as RLink, type Seller } from "@/lib/rillo";

/** A seller's public page: every open link in one place, like a link-in-bio shop. */
export function Shop({ handle }: { handle: string }) {
  const [data, setData] = useState<{ addr: string; seller: Seller; links: RLink[] } | null | undefined>(undefined);
  const [err, setErr] = useState("");

  useEffect(() => {
    (async () => {
      const addr = await byHandle(handle);
      if (!addr) return setData(null);
      const [seller, links] = await Promise.all([getSeller(addr), linksOf(addr)]);
      setData(seller ? { addr, seller, links: links.filter((l) => l.active) } : null);
    })().catch((e) => setErr(explainError(e)));
  }, [handle]);

  if (err) return <Notice tone="error">{err}</Notice>;
  if (data === undefined) return <div className="h-[420px] animate-pulse rounded-[28px] bg-white/[0.04]" />;
  if (data === null)
    return (
      <div className="mx-auto max-w-md rounded-[28px] bg-deep p-8">
        <h1 className="text-[26px] font-light">There&apos;s no shop called @{handle}.</h1>
        <p className="mt-3 text-stone">
          It could be yours.{" "}
          <Link href="/app" className="text-mist underline underline-offset-4">
            Claim it on Rillo
          </Link>
        </p>
      </div>
    );

  const { seller, links, addr } = data;
  return (
    <div className="animate-rise">
      <header className="flex flex-col gap-6 pt-6 pb-12 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-5">
          <span className="water grid size-20 place-items-center rounded-[26px] text-[36px] font-light text-riverbed">
            {seller.handle[0]?.toUpperCase()}
          </span>
          <div>
            <h1 className="text-[40px] leading-none font-light tracking-[-0.035em] text-foam">@{seller.handle}</h1>
            <p className="mt-2 font-mono text-[13px] text-stone">{short(addr, 6)}</p>
          </div>
        </div>
        <p className="tnum text-[15px] text-stone">
          {seller.count} {seller.count === 1 ? "sale" : "sales"} on Rillo
        </p>
      </header>

      {links.length === 0 ? (
        <Notice>Nothing for sale right now. Check back soon.</Notice>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {links.map((l) => (
            <li key={l.id}>
              <Link
                href={`/l/${l.id}`}
                className="group flex h-full flex-col rounded-[24px] bg-foam p-6 text-riverbed transition hover:-translate-y-0.5"
              >
                <span className="text-[13px] text-slate">{KIND_LABEL[l.kind]}</span>
                <span className="mt-6 text-[21px] leading-snug font-light tracking-[-0.01em]">{l.title}</span>
                {l.note && <span className="mt-2 line-clamp-2 text-[14px] leading-relaxed text-slate">{l.note}</span>}
                <span className="mt-auto flex items-center justify-between pt-6">
                  <span className="tnum text-[20px]">
                    {l.kind === 1 ? (l.price > 0n ? `from ${usdc(l.price)}` : "Any amount") : `${usdc(l.price)}`}
                    {!(l.kind === 1 && l.price === 0n) && <span className="text-[14px] text-slate"> USDC</span>}
                  </span>
                  <span className="rounded-full bg-riverbed px-4 py-2 text-[14px] font-medium text-foam group-hover:bg-deep">
                    {l.kind === 1 ? "Tip" : "Pay"}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
