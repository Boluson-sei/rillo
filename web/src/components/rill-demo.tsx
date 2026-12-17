"use client";

import { useEffect, useRef, useState } from "react";

type Source = { key: string; name: string; time: string; soon?: boolean };

const SOURCES: Source[] = [
  { key: "ethereum", name: "Ethereum", time: "about 40 seconds" },
  { key: "base", name: "Base", time: "about 30 seconds" },
  { key: "stellar", name: "Stellar", time: "about 5 seconds" },
  { key: "solana", name: "Solana", time: "", soon: true },
];

const Y = [12.5, 37.5, 62.5, 87.5];

type Phase = "idle" | "flowing" | "paid";

/** The hero: pick where the buyer's dollars are, watch them land as one payment. */
export function RillDemo() {
  const [active, setActive] = useState<number | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touched = useRef(false);

  const run = (i: number) => {
    if (SOURCES[i].soon) return;
    if (timer.current) clearTimeout(timer.current);
    setActive(i);
    setPhase("flowing");
    timer.current = setTimeout(() => setPhase("paid"), 1900);
  };

  // One orchestrated moment on load: a payment arrives from Base.
  useEffect(() => {
    const t = setTimeout(() => {
      if (!touched.current) run(1);
    }, 900);
    return () => {
      clearTimeout(t);
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const src = active !== null ? SOURCES[active] : null;

  return (
    <div className="relative" role="group" aria-label="Interactive demo with example data">
      <div className="grid grid-cols-[minmax(0,150px)_1fr_minmax(0,290px)] items-stretch gap-0 max-md:grid-cols-1 max-md:gap-5">
        {/* sources */}
        <div className="relative h-[380px] max-md:flex max-md:h-auto max-md:flex-wrap max-md:gap-2">
          {SOURCES.map((s, i) => (
            <button
              key={s.key}
              type="button"
              disabled={s.soon}
              aria-pressed={active === i}
              onClick={() => {
                touched.current = true;
                run(i);
              }}
              style={{ top: `${Y[i]}%` }}
              className={`absolute left-0 flex h-11 -translate-y-1/2 items-center gap-2 rounded-full pr-4 pl-2 text-[14px] font-medium transition max-md:static max-md:translate-y-0 ${
                active === i
                  ? "bg-chalk text-ink"
                  : s.soon
                    ? "cursor-not-allowed text-slate ring-1 ring-white/[0.06]"
                    : "bg-white/[0.06] text-sand ring-1 ring-white/10 hover:bg-white/[0.12]"
              }`}
            >
              <ChainDot k={s.key} dim={s.soon} />
              {s.name}
              {s.soon && <span className="text-[12px] font-normal text-slate">soon</span>}
            </button>
          ))}
        </div>

        {/* the rills */}
        <svg viewBox="0 0 200 400" preserveAspectRatio="none" className="h-[380px] w-full max-md:hidden" aria-hidden>
          <defs>
            <linearGradient id="rill-glow" x1="0" x2="1">
              <stop offset="0" stopColor="#FF7A2F" />
              <stop offset="1" stopColor="#FFB25C" />
            </linearGradient>
          </defs>
          {Y.map((y, i) => {
            const yy = (y / 100) * 400;
            const d = `M0 ${yy} C 110 ${yy}, 90 200, 200 200`;
            const on = active === i && phase !== "idle";
            return (
              <g key={i}>
                <path d={d} fill="none" stroke="rgba(246,243,238,0.09)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
                {on && (
                  <path
                    d={d}
                    fill="none"
                    stroke="url(#rill-glow)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeDasharray="10 14"
                    vectorEffect="non-scaling-stroke"
                    className={phase === "flowing" ? "animate-flow" : ""}
                    opacity={phase === "paid" ? 0.55 : 1}
                  />
                )}
              </g>
            );
          })}
        </svg>

        {/* the payment link */}
        <div className="flex items-center">
          <div className="w-full rounded-[24px] bg-chalk p-5 text-ink shadow-[0_30px_90px_-20px_rgba(255,122,47,0.45)]">
            <div className="flex items-center justify-between">
              <span className="text-[13px] text-slate">rillo / @studio-ada</span>
              <Status phase={phase} source={src?.name} />
            </div>
            <h3 className="mt-5 text-[19px] leading-snug font-medium">Logo design, 3 concepts</h3>
            <p className="tnum mt-1 text-[34px] font-light tracking-[-0.03em]">
              25.00 <span className="text-[16px] font-normal text-slate">USDC</span>
            </p>
            <div className="mt-5 border-t border-ink/10 pt-4 text-[14px]">
              {phase === "paid" ? (
                <dl className="tnum grid animate-rise grid-cols-[1fr_auto] gap-y-1.5">
                  <dt className="text-slate">Seller receives</dt>
                  <dd className="font-medium">24.81</dd>
                  <dt className="text-slate">Referrer</dt>
                  <dd>0.05</dd>
                  <dt className="text-slate">Rillo</dt>
                  <dd>0.14</dd>
                  <dt className="text-slate">Left in Rillo&apos;s contract</dt>
                  <dd>0.00</dd>
                </dl>
              ) : (
                <p className="leading-relaxed text-slate">
                  {phase === "flowing" && src
                    ? `Paying from ${src.name}. Lands on Stellar in ${src.time}.`
                    : "Pick where the buyer's dollars are."}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
      <p className="mt-4 text-[13px] text-stone">Example data. The real thing is one click away.</p>
    </div>
  );
}

function Status({ phase, source }: { phase: Phase; source?: string }) {
  if (phase === "paid")
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-gold px-2.5 py-1 text-[12px] font-medium text-ink">
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
          <path d="M2.5 6.2 5 8.5l4.5-5" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        </svg>
        Paid via {source}
      </span>
    );
  if (phase === "flowing")
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-ink px-2.5 py-1 text-[12px] font-medium text-chalk">
        <span className="size-1.5 animate-pulse rounded-full bg-ember" />
        Arriving
      </span>
    );
  return <span className="rounded-full bg-ink/[0.06] px-2.5 py-1 text-[12px] text-slate">Unpaid</span>;
}

export function ChainDot({ k, dim, size = 26 }: { k: string; dim?: boolean; size?: number }) {
  const s = { width: size, height: size };
  const base = `grid shrink-0 place-items-center rounded-full ${dim ? "opacity-40" : ""}`;
  if (k === "ethereum")
    return (
      <span className={`${base} bg-[#627EEA]`} style={s}>
        <svg width={size * 0.46} height={size * 0.62} viewBox="0 0 10 16" aria-hidden>
          <path d="M5 0 0 8.2 5 11 10 8.2z" fill="#fff" opacity=".9" />
          <path d="M5 12 0 9.2 5 16l5-6.8z" fill="#fff" opacity=".7" />
        </svg>
      </span>
    );
  if (k === "base")
    return (
      <span className={`${base} bg-[#0052FF]`} style={s}>
        <span className="block rounded-[2px] bg-white" style={{ width: size * 0.38, height: size * 0.38 }} />
      </span>
    );
  if (k === "arbitrum")
    return (
      <span className={`${base} bg-[#213147]`} style={s}>
        <svg width={size * 0.6} height={size * 0.6} viewBox="0 0 16 16" aria-hidden>
          <path d="M8 1.5 13.6 4.75v6.5L8 14.5 2.4 11.25v-6.5z" fill="none" stroke="#9DCCED" strokeWidth="1.3" />
          <path d="M6.6 4.8 4.4 10.6h1.5l2.2-5.8zM9.4 4.8h-1.5l2.2 5.8h1.5z" fill="#28A0F0" />
        </svg>
      </span>
    );
  if (k === "polygon")
    return (
      <span className={`${base} bg-[#7B3FE4]`} style={s}>
        <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 16 16" aria-hidden>
          <path d="M3 5.5 6 3.8l3 1.7v3.4L6 10.6 3 8.9zM7 7.1l3-1.7 3 1.7v3.4l-3 1.7-3-1.7z" fill="none" stroke="#fff" strokeWidth="1.3" strokeLinejoin="round" />
        </svg>
      </span>
    );
  if (k === "stellar")
    return (
      <span className={`${base} bg-black ring-1 ring-white/25`} style={s}>
        <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 16 16" aria-hidden>
          <path d="M8 0c.5 4.2 3.3 7.5 8 8-4.7.5-7.5 3.8-8 8-.5-4.2-3.3-7.5-8-8 4.7-.5 7.5-3.8 8-8z" fill="#fff" />
        </svg>
      </span>
    );
  return (
    <span className={`${base} bg-gradient-to-br from-[#9945FF] to-[#14F195]`} style={s}>
      <span className="block h-[2px] w-[45%] rounded bg-white shadow-[0_-4px_0_white,0_4px_0_white]" />
    </span>
  );
}
