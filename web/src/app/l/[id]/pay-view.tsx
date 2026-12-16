"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChainDot } from "@/components/rill-demo";
import { Notice } from "@/components/ui";
import { EVM_CHAINS, STELLAR, type EvmChainKey } from "@/lib/config";
import { KIND_LABEL, short, toUnits, usdc } from "@/lib/format";
import {
  explainError,
  getLink,
  getSeller,
  prepareCall,
  prepareTrustline,
  sv,
  usdcStatus,
  type Link as RLink,
} from "@/lib/rillo";
import { burn, burnAmounts, connectEvm, fastFeeBps, waitForAttestation, type BurnStep } from "@/lib/cctp";
import { useWallet } from "@/lib/wallet";
import { setStored, useStored } from "@/lib/client";

type Method = "stellar" | EvmChainKey;

const METHODS: { key: Method; label: string; sub: string }[] = [
  { key: "stellar", label: "Stellar", sub: "Any Stellar wallet" },
  { key: "base", label: "Base", sub: "MetaMask or similar" },
  { key: "ethereum", label: "Ethereum", sub: "MetaMask or similar" },
];

const TIPS = ["3", "5", "10", "25"];

export function PayView({ id }: { id: number }) {
  const [link, setLink] = useState<RLink | null | undefined>(undefined);
  const [handle, setHandle] = useState<string>("");
  const [method, setMethod] = useState<Method>("stellar");
  const [custom, setCustom] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    getLink(id)
      .then(async (l) => {
        setLink(l);
        if (l) setHandle((await getSeller(l.seller))?.handle ?? "");
        if (l?.kind === 1) setCustom(l.price <= 50000000n ? "5" : usdc(l.price));
      })
      .catch((e) => setErr(explainError(e)));
  }, [id]);

  if (err) return <Notice tone="error">{err}</Notice>;
  if (link === undefined) return <div className="h-[520px] animate-pulse rounded-[28px] bg-white/[0.04]" />;
  if (link === null)
    return (
      <div className="rounded-[28px] bg-deep p-8">
        <h1 className="text-[26px] font-light">This link doesn&apos;t exist.</h1>
        <p className="mt-3 text-stone">Check the address with whoever sent it to you.</p>
      </div>
    );

  let amount: bigint | null = link.price;
  let amountErr = "";
  if (link.kind === 1) {
    try {
      amount = toUnits(custom || "0");
      if (amount <= 0n) amountErr = "Enter an amount.";
      else if (amount < link.price) amountErr = `The minimum here is ${usdc(link.price)} USDC.`;
      else if (amount % 100000n !== 0n) amountErr = "Use at most 2 decimals.";
    } catch (e) {
      amount = null;
      amountErr = (e as Error).message;
    }
  }
  const ready = !amountErr && amount !== null && amount > 0n;

  return (
    <div className="flex animate-rise flex-col gap-4">
      <article className="rounded-[28px] bg-foam p-7 text-riverbed">
        <div className="flex items-center justify-between text-[14px] text-slate">
          {handle ? (
            <Link href={`/@${handle}`} className="hover:text-riverbed">
              @{handle}
            </Link>
          ) : (
            <span className="font-mono text-[13px]">{short(link.seller)}</span>
          )}
          <span>{KIND_LABEL[link.kind]}</span>
        </div>
        <h1 className="mt-8 text-[28px] leading-tight font-light tracking-[-0.02em]">{link.title}</h1>
        {link.note && <p className="mt-2 text-[15px] leading-relaxed text-slate">{link.note}</p>}

        {link.kind === 1 ? (
          <div className="mt-6">
            <div className="flex flex-wrap gap-2">
              {TIPS.filter((t) => toUnits(t) >= link.price).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setCustom(t)}
                  aria-pressed={custom === t}
                  className={`tnum h-11 rounded-full px-5 text-[15px] transition ${
                    custom === t ? "bg-riverbed text-foam" : "border border-riverbed/15 hover:border-riverbed/40"
                  }`}
                >
                  ${t}
                </button>
              ))}
            </div>
            <label className="mt-4 flex h-14 items-center gap-2 rounded-2xl border border-riverbed/15 px-4 focus-within:border-riverbed/50">
              <span className="sr-only">Amount in USDC</span>
              <input
                inputMode="decimal"
                value={custom}
                onChange={(e) => setCustom(e.target.value.replace(/[^\d.]/g, ""))}
                className="tnum w-full bg-transparent text-[24px] font-light outline-none"
              />
              <span className="text-[15px] text-slate">USDC</span>
            </label>
            {amountErr && custom && <p className="mt-2 text-[14px] text-[#b33]">{amountErr}</p>}
          </div>
        ) : (
          <p className="tnum mt-6 text-[44px] leading-none font-light tracking-[-0.03em]">
            {usdc(link.price)} <span className="text-[18px] font-normal text-slate">USDC</span>
          </p>
        )}
      </article>

      {!link.active ? (
        <Notice>
          {link.kind === 2 ? "This invoice has been paid. " : "The seller has closed this link. "}
          {handle && (
            <Link href={`/@${handle}`} className="underline underline-offset-4">
              See their other links
            </Link>
          )}
        </Notice>
      ) : (
        <section className="rounded-[28px] border border-white/[0.08] bg-deep/80 p-5 backdrop-blur">
          <h2 className="px-1 text-[15px] text-stone">Pay with USDC on</h2>
          <div role="radiogroup" className="mt-3 grid grid-cols-3 gap-2">
            {METHODS.map((m) => (
              <button
                key={m.key}
                type="button"
                role="radio"
                aria-checked={method === m.key}
                onClick={() => setMethod(m.key)}
                className={`flex flex-col items-start gap-2 rounded-2xl p-3 text-left transition ${
                  method === m.key ? "bg-foam text-riverbed" : "bg-white/[0.04] text-mist hover:bg-white/[0.08]"
                }`}
              >
                <ChainDot k={m.key} size={24} />
                <span className="text-[15px] font-medium">{m.label}</span>
              </button>
            ))}
          </div>
          <div className="mt-4">
            {method === "stellar" ? (
              <PayStellar link={link} amount={ready ? amount! : null} />
            ) : (
              <PayEvm key={method} chain={method} link={link} amount={ready ? amount! : null} />
            )}
          </div>
        </section>
      )}
    </div>
  );
}

// ---------------- Stellar ----------------

function PayStellar({ link, amount }: { link: RLink; amount: bigint | null }) {
  const { address, connect, signAndSend } = useWallet();
  const router = useRouter();
  const [st, setSt] = useState<{ exists: boolean; trusted: boolean; balance: bigint } | null>(null);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");

  const refresh = useCallback(() => {
    if (address) usdcStatus(address).then(setSt);
  }, [address]);
  useEffect(refresh, [refresh]);

  if (!address)
    return (
      <PayButton onClick={() => connect()} disabled={!amount}>
        Connect a Stellar wallet
      </PayButton>
    );

  const run = async (label: string, fn: () => Promise<void>) => {
    setErr("");
    setBusy(label);
    try {
      await fn();
    } catch (e) {
      setErr(explainError(e));
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="flex justify-between px-1 text-[14px] text-stone">
        <span className="font-mono text-[13px]">{short(address, 5)}</span>
        <span className="tnum">{st ? (st.trusted ? `${usdc(st.balance)} USDC` : "No USDC yet") : "…"}</span>
      </p>
      {st && !st.exists && <Notice tone="error">This account isn&apos;t active on {STELLAR.name}. Fund it with XLM first.</Notice>}
      {st?.exists && !st.trusted && (
        <>
          <Notice>Your wallet needs to accept USDC once before it can pay with it.</Notice>
          <PayButton
            busy={busy === "trust"}
            onClick={() =>
              run("trust", async () => {
                await signAndSend(await prepareTrustline(address));
                refresh();
              })
            }
          >
            Accept USDC in this wallet
          </PayButton>
        </>
      )}
      {st?.trusted && amount !== null && st.balance < amount && (
        <Notice>
          You need {usdc(amount - st.balance)} more USDC. On testnet, get free USDC at{" "}
          <a className="underline underline-offset-4" href="https://faucet.circle.com" target="_blank" rel="noreferrer">
            faucet.circle.com
          </a>{" "}
          (pick Stellar).
        </Notice>
      )}
      {st?.trusted && (
        <PayButton
          disabled={!amount || st.balance < (amount ?? 0n)}
          busy={busy === "pay"}
          onClick={() =>
            run("pay", async () => {
              const xdr = await prepareCall(address, "pay", [sv.addr(address), sv.u64(link.id), sv.i128(amount!)]);
              const { hash } = await signAndSend(xdr);
              router.push(`/r/${hash}`);
            })
          }
        >
          {amount ? `Pay ${usdc(amount)} USDC` : "Enter an amount"}
        </PayButton>
      )}
      {err && <Notice tone="error">{err}</Notice>}
    </div>
  );
}

// ---------------- Base / Ethereum via CCTP ----------------

type Pending = { chain: EvmChainKey; burnTx: string; linkId: number };
const pendingKey = (id: number) => `rillo:pending:${id}`;

const STEPS: { key: BurnStep; label: string }[] = [
  { key: "approve", label: "Allow USDC to be sent" },
  { key: "burn", label: "Send from your wallet" },
  { key: "attest", label: "Circle confirms the transfer" },
  { key: "settle", label: "Lands on Stellar and is split" },
];

function PayEvm({ chain, link, amount }: { chain: EvmChainKey; link: RLink; amount: bigint | null }) {
  const cfg = EVM_CHAINS[chain];
  const router = useRouter();
  const [acct, setAcct] = useState<{ account: string; balance: bigint } | null>(null);
  const [feeBps, setFeeBps] = useState<number | null>(null);
  const [step, setStep] = useState<BurnStep | null>(null);
  const [burnTx, setBurnTx] = useState("");
  const [err, setErr] = useState("");
  const stored = useStored(pendingKey(link.id));
  const pendingNow = stored ? (JSON.parse(stored) as Pending) : null;
  const resume = pendingNow && pendingNow.chain === chain ? pendingNow : null;
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    fastFeeBps(chain).then(setFeeBps);
    return () => abort.current?.abort();
  }, [chain, link.id]);

  const target6 = amount !== null ? amount / 10n : null;
  const plan = target6 !== null && feeBps !== null ? burnAmounts(target6, feeBps) : null;

  const finish = async (p: Pending) => {
    abort.current = new AbortController();
    setStep("attest");
    setBurnTx(p.burnTx);
    const att = await waitForAttestation(p.chain, p.burnTx, abort.current.signal);
    setStep("settle");
    const r = await fetch("/api/relay", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(att) });
    const j = (await r.json()) as { hash?: string; error?: string };
    if (!r.ok || !j.hash) throw new Error(j.error ?? "The relayer couldn't finish this payment.");
    setStored(pendingKey(link.id), null);
    setStep("done");
    router.push(`/r/${j.hash}`);
  };

  const go = async () => {
    setErr("");
    try {
      if (!plan) return;
      const p = await burn(chain, link.id, plan.amount, plan.maxFee, (s) => setStep(s));
      const pending: Pending = { chain, burnTx: p, linkId: link.id };
      setStored(pendingKey(link.id), JSON.stringify(pending));
      await finish(pending);
    } catch (e) {
      setErr(explainError(e));
      setStep(null);
    }
  };

  if (resume && !step)
    return (
      <div className="flex flex-col gap-3">
        <Notice>
          You already sent a payment from {cfg.short} for this link (
          <a className="underline" href={`${cfg.explorer}/tx/${resume.burnTx}`} target="_blank" rel="noreferrer">
            {short(resume.burnTx, 6)}
          </a>
          ). Finish it here so you don&apos;t pay twice.
        </Notice>
        <PayButton
          onClick={() =>
            finish(resume).catch((e) => {
              setErr(explainError(e));
              setStep(null);
            })
          }
        >
          Finish this payment
        </PayButton>
        <button type="button" className="text-[13px] text-stone underline underline-offset-4" onClick={() => setStored(pendingKey(link.id), null)}>
          Start a new payment instead
        </button>
        {err && <Notice tone="error">{err}</Notice>}
      </div>
    );

  if (step)
    return (
      <div className="flex flex-col gap-4">
        <ol className="flex flex-col gap-3" aria-live="polite">
          {STEPS.map((s, i) => {
            const idx = STEPS.findIndex((x) => x.key === step);
            const state = step === "done" || i < idx ? "done" : i === idx ? "now" : "next";
            return (
              <li key={s.key} className="flex items-center gap-3">
                <span
                  className={`tnum grid size-7 place-items-center rounded-full text-[13px] ${
                    state === "done" ? "water text-riverbed" : state === "now" ? "bg-foam text-riverbed" : "bg-white/[0.06] text-stone"
                  }`}
                >
                  {state === "done" ? "✓" : i + 1}
                </span>
                <span className={state === "next" ? "text-stone" : "text-foam"}>{s.label}</span>
                {state === "now" && <span className="ml-auto size-2 animate-pulse rounded-full bg-glacier" />}
              </li>
            );
          })}
        </ol>
        {burnTx && (
          <p className="text-[13px] text-stone">
            Sent on {cfg.short}:{" "}
            <a className="font-mono text-glacier" href={`${cfg.explorer}/tx/${burnTx}`} target="_blank" rel="noreferrer">
              {short(burnTx, 6)}
            </a>
            . You can close this page and come back; the payment will wait.
          </p>
        )}
        {err && <Notice tone="error">{err}</Notice>}
      </div>
    );

  return (
    <div className="flex flex-col gap-3">
      {plan && (
        <dl className="tnum grid grid-cols-[1fr_auto] gap-y-1.5 px-1 text-[14px]">
          <dt className="text-stone">Price</dt>
          <dd>{usdc(amount!)} USDC</dd>
          <dt className="text-stone">Circle fast-transfer fee</dt>
          <dd>{(Number(plan.maxFee) / 1e6).toFixed(4)} USDC</dd>
          <dt className="text-mist">You pay on {cfg.short}</dt>
          <dd className="font-medium text-foam">{(Number(plan.amount) / 1e6).toFixed(4)} USDC</dd>
        </dl>
      )}
      {acct ? (
        <>
          <p className="flex justify-between px-1 text-[14px] text-stone">
            <span className="font-mono text-[13px]">{short(acct.account, 5)}</span>
            <span className="tnum">{(Number(acct.balance) / 1e6).toFixed(2)} USDC on {cfg.short}</span>
          </p>
          {plan && acct.balance < plan.amount && (
            <Notice>
              Not enough USDC on {cfg.name}. On testnet, get free USDC at{" "}
              <a className="underline underline-offset-4" href="https://faucet.circle.com" target="_blank" rel="noreferrer">
                faucet.circle.com
              </a>
              , plus a little {cfg.name} ETH for gas.
            </Notice>
          )}
          <PayButton onClick={go} disabled={!plan || acct.balance < plan.amount}>
            {plan ? `Pay from ${cfg.short}` : "Enter an amount"}
          </PayButton>
        </>
      ) : (
        <PayButton
          disabled={!amount}
          onClick={async () => {
            setErr("");
            try {
              const a = await connectEvm(chain);
              setAcct({ account: a.account, balance: a.balance });
            } catch (e) {
              setErr(explainError(e));
            }
          }}
        >
          Connect wallet on {cfg.short}
        </PayButton>
      )}
      {err && <Notice tone="error">{err}</Notice>}
      <p className="px-1 text-[13px] leading-relaxed text-stone">
        Uses Circle&apos;s own transfer service (CCTP). The seller gets USDC on Stellar, usually within a minute.
      </p>
    </div>
  );
}

function PayButton({ children, onClick, disabled, busy }: { children: React.ReactNode; onClick: () => void; disabled?: boolean; busy?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || busy}
      className="water flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-[16px] font-medium text-riverbed transition hover:brightness-110 active:scale-[0.99] disabled:opacity-40"
    >
      {busy && <span className="size-4 animate-spin rounded-full border-2 border-riverbed/30 border-t-riverbed" />}
      {children}
    </button>
  );
}
