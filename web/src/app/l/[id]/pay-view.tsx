"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChainDot } from "@/components/rill-demo";
import { Notice } from "@/components/ui";
import { CCTP, EVM_CHAINS, STELLAR, type EvmChainKey } from "@/lib/config";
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
import { burn, burnAmounts, connectEvm, fastFeeBps, waitForAttestation, type BurnStep, type StepInfo } from "@/lib/cctp";
import { useWallet } from "@/lib/wallet";
import { setStored, useStored } from "@/lib/client";

type Method = "stellar" | EvmChainKey;

const METHODS: { key: Method; label: string; sub: string }[] = [
  { key: "stellar", label: "Stellar", sub: "Any Stellar wallet" },
  { key: "base", label: "Base", sub: "MetaMask or similar" },
  { key: "ethereum", label: "Ethereum", sub: "MetaMask or similar" },
  { key: "arbitrum", label: "Arbitrum", sub: "MetaMask or similar" },
  { key: "polygon", label: "Polygon", sub: "MetaMask or similar" },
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
      <div className="rounded-[28px] bg-panel p-8">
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
      <article className="rounded-[28px] bg-chalk p-7 text-ink">
        <div className="flex items-center justify-between text-[14px] text-slate">
          {handle ? (
            <Link href={`/@${handle}`} className="hover:text-ink">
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
                    custom === t ? "bg-ink text-chalk" : "border border-ink/15 hover:border-ink/40"
                  }`}
                >
                  ${t}
                </button>
              ))}
            </div>
            <label className="mt-4 flex h-14 items-center gap-2 rounded-2xl border border-ink/15 px-4 focus-within:border-ink/50">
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
        <section className="rounded-[28px] border border-white/[0.08] bg-panel/80 p-5 backdrop-blur">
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
                  method === m.key ? "bg-chalk text-ink" : "bg-white/[0.04] text-sand hover:bg-white/[0.08]"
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
  const [acct, setAcct] = useState<{ account: string; balance: bigint; gas: bigint } | null>(null);
  const [feeBps, setFeeBps] = useState<number | null>(null);
  const [step, setStep] = useState<BurnStep | null>(null);
  const [info, setInfo] = useState<StepInfo | null>(null);
  // Bumped on Cancel, so a wallet prompt answered later can't drag the page back.
  const run = useRef(0);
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
    const me = ++run.current;
    try {
      if (!plan) return;
      const p = await burn(chain, link.id, plan.amount, plan.maxFee, (s, i) => {
        if (run.current !== me) return;
        setStep(s);
        setInfo(i ?? null);
      });
      // The money has left the wallet: remember it even if the page was cancelled.
      const pending: Pending = { chain, burnTx: p, linkId: link.id };
      setStored(pendingKey(link.id), JSON.stringify(pending));
      if (run.current !== me) return;
      setInfo(null);
      await finish(pending);
    } catch (e) {
      if (run.current !== me) return;
      setErr(explainError(e));
      setStep(null);
      setInfo(null);
    }
  };

  const cancel = () => {
    run.current++;
    setStep(null);
    setInfo(null);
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
                    state === "done" ? "glow text-ink" : state === "now" ? "bg-chalk text-ink" : "bg-white/[0.06] text-stone"
                  }`}
                >
                  {state === "done" ? "✓" : i + 1}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className={state === "next" ? "text-stone" : "text-chalk"}>{s.label}</span>
                  {state === "now" && info?.wait === "wallet" && (
                    <span className="text-[13px] text-flame">Confirm it in MetaMask. If no window opened, click the MetaMask icon in your browser.</span>
                  )}
                  {state === "now" && info?.wait === "wallet" && plan && (
                    <span className="mt-1 text-[13px] leading-relaxed text-stone">
                      {s.key === "approve" ? (
                        <>
                          Check that MetaMask shows a spending cap of <span className="tnum text-sand">{fmt6(plan.amount)} USDC</span> for{" "}
                          <span className="font-mono text-sand">{short(CCTP.tokenMessengerV2, 4)}</span> (Circle). If either differs, reject it.
                        </>
                      ) : (
                        <>
                          This sends <span className="tnum text-sand">{fmt6(plan.amount)} USDC</span> to Circle, who delivers it to the seller on Stellar.
                        </>
                      )}
                    </span>
                  )}
                  {state === "now" && info?.wait === "chain" && (
                    <span className="text-[13px] text-stone">
                      Waiting for {cfg.short} to confirm{" "}
                      <a className="font-mono text-ember underline underline-offset-2" href={`${cfg.explorer}/tx/${info.hash}`} target="_blank" rel="noreferrer">
                        {short(info.hash, 5)}
                      </a>
                      {cfg.key === "ethereum" ? " (usually 15–30 seconds)" : " (a few seconds)"}
                    </span>
                  )}
                </span>
                {state === "now" && <span className="ml-auto size-2 shrink-0 animate-pulse rounded-full bg-ember" />}
              </li>
            );
          })}
        </ol>
        {burnTx && (
          <p className="text-[13px] text-stone">
            Sent on {cfg.short}:{" "}
            <a className="font-mono text-ember" href={`${cfg.explorer}/tx/${burnTx}`} target="_blank" rel="noreferrer">
              {short(burnTx, 6)}
            </a>
            . You can close this page and come back; the payment will wait.
          </p>
        )}
        {err && <Notice tone="error">{err}</Notice>}
        {(step === "approve" || step === "burn") && !burnTx && (
          <button type="button" onClick={cancel} className="self-start text-[13px] text-stone underline underline-offset-4 hover:text-sand">
            Cancel
          </button>
        )}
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
          <dt className="text-sand">You pay on {cfg.short}</dt>
          <dd className="font-medium text-chalk">{(Number(plan.amount) / 1e6).toFixed(4)} USDC</dd>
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
              , plus a little {cfg.name} {cfg.gasToken} for gas.
            </Notice>
          )}
          {acct.gas < cfg.minGas && (
            <Notice>
              This wallet doesn&apos;t have enough {cfg.name} {cfg.gasToken} to pay the network fee, so MetaMask can&apos;t send the
              payment. Get a little free test {cfg.gasToken} ({cfg.gasPlenty} is plenty) and press Check again.
              {cfg.faucet && (
                <>
                  {" "}
                  The{" "}
                  <a className="underline underline-offset-4" href={cfg.faucet.url} target="_blank" rel="noreferrer">
                    {cfg.faucet.label}
                  </a>{" "}
                  {cfg.faucet.note}
                </>
              )}
            </Notice>
          )}
          {acct.gas < cfg.minGas && (
            <button
              type="button"
              className="self-start text-[13px] text-sand underline underline-offset-4"
              onClick={async () => {
                const a = await connectEvm(chain);
                setAcct({ account: a.account, balance: a.balance, gas: a.gas });
              }}
            >
              Check again
            </button>
          )}
          <PayButton onClick={go} disabled={!plan || acct.balance < plan.amount || acct.gas < cfg.minGas}>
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
              setAcct({ account: a.account, balance: a.balance, gas: a.gas });
            } catch (e) {
              setErr(explainError(e));
            }
          }}
        >
          Connect wallet on {cfg.short}
        </PayButton>
      )}
      {err && <Notice tone="error">{err}</Notice>}
      <WalletExplainer chain={chain} amount={plan?.amount ?? null} />
    </div>
  );
}

const fmt6 = (x: bigint) => (Number(x) / 1e6).toFixed(4);

/** Says, before anything opens, exactly what the wallet will ask for, so a buyer can check it. */
function WalletExplainer({ chain, amount }: { chain: EvmChainKey; amount: bigint | null }) {
  const cfg = EVM_CHAINS[chain];
  const sum = amount !== null ? `${fmt6(amount)} USDC` : "the amount above";
  const circle = (
    <a
      className="font-mono text-sand underline decoration-edge underline-offset-2 hover:text-chalk"
      href={`${cfg.explorer}/address/${CCTP.tokenMessengerV2}`}
      target="_blank"
      rel="noreferrer"
    >
      {short(CCTP.tokenMessengerV2, 4)}
    </a>
  );
  return (
    <section className="mt-1 rounded-2xl border border-edge/70 bg-white/[0.02] p-4 text-[13px] leading-relaxed">
      <h3 className="text-[14px] font-medium text-sand">What your wallet will ask</h3>
      <ol className="mt-2.5 flex flex-col gap-2.5 text-stone">
        <li className="flex gap-2.5">
          <span className="tnum mt-px grid size-5 shrink-0 place-items-center rounded-full bg-white/[0.06] text-[11px] text-sand">1</span>
          <span>
            <span className="text-sand">Allow {sum}.</span> A spending cap for Circle&apos;s transfer contract {circle}, for this payment only. Skipped if
            you&apos;ve already allowed enough.
          </span>
        </li>
        <li className="flex gap-2.5">
          <span className="tnum mt-px grid size-5 shrink-0 place-items-center rounded-full bg-white/[0.06] text-[11px] text-sand">2</span>
          <span>
            <span className="text-sand">Send it.</span> Circle takes the USDC on {cfg.short} and delivers it on Stellar, where the Rillo contract
            pays the seller in the same step, usually within a minute.
          </span>
        </li>
      </ol>
      <p className="mt-3 border-t border-edge/60 pt-3 text-stone">
        Rillo never asks for an unlimited allowance, a signature or your recovery phrase, and never holds your money. Rillo is a new site,
        so your wallet may show a warning. The two checks above are how to make sure.{" "}
        <a className="text-sand underline decoration-edge underline-offset-2 hover:text-chalk" href="https://github.com/Boluson-sei/rillo" target="_blank" rel="noreferrer">
          Read the code
        </a>
        .
      </p>
    </section>
  );
}

function PayButton({ children, onClick, disabled, busy }: { children: React.ReactNode; onClick: () => void; disabled?: boolean; busy?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || busy}
      className="glow flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-[16px] font-medium text-ink transition hover:brightness-110 active:scale-[0.99] disabled:opacity-40"
    >
      {busy && <span className="size-4 animate-spin rounded-full border-2 border-ink/30 border-t-ink" />}
      {children}
    </button>
  );
}
