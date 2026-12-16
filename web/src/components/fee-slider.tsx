"use client";

import { useId, useState } from "react";

const ROWS = [
  { name: "Rillo", note: "0.75%, any chain in, USDC out on Stellar", fee: (a: number) => a * 0.0075, ours: true },
  { name: "Stripe stablecoin payments", note: "1.5%, limited to some US businesses", fee: (a: number) => a * 0.015 },
  { name: "Typical online card checkout", note: "2.9% + $0.30, paid out days later", fee: (a: number) => a * 0.029 + 0.3 },
];

const money = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function FeeSlider() {
  const [amount, setAmount] = useState(250);
  const id = useId();
  return (
    <div className="rounded-[28px] bg-foam p-6 text-riverbed sm:p-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <label htmlFor={id} className="text-[15px] text-slate">
          A sale of
        </label>
        <output htmlFor={id} className="tnum text-[44px] leading-none font-light tracking-[-0.03em]">
          ${money(amount)}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={5}
        max={2000}
        step={5}
        value={amount}
        onChange={(e) => setAmount(Number(e.target.value))}
        className="mt-6 h-2 w-full cursor-pointer accent-riverbed"
      />
      <ul className="mt-8 flex flex-col gap-5">
        {ROWS.map((r) => {
          const fee = r.fee(amount);
          const keep = amount - fee;
          return (
            <li key={r.name} className="grid grid-cols-[1fr_auto] items-baseline gap-x-6 gap-y-2">
              <div>
                <p className={`text-[16px] ${r.ours ? "font-medium" : ""}`}>{r.name}</p>
                <p className="text-[13px] text-slate">{r.note}</p>
              </div>
              <p className="tnum text-right text-[15px]">
                you keep <span className={`text-[20px] ${r.ours ? "font-medium" : ""}`}>${money(keep)}</span>
                <span className="block text-[13px] text-slate">fee ${money(fee)}</span>
              </p>
              <div className="col-span-2 h-2 overflow-hidden rounded-full bg-riverbed/[0.07]">
                <div
                  className={`h-full rounded-full transition-[width] duration-300 ${r.ours ? "water" : "bg-riverbed/25"}`}
                  style={{ width: `${Math.max(2, (fee / (amount * 0.029 + 0.3)) * 100)}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-6 text-[13px] text-slate">
        Bars show the fee, scaled to the card rate. Stripe&apos;s rate is from its stablecoin payments docs; card rates vary by provider.
      </p>
    </div>
  );
}
