"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button, Field, Footer, Nav, Notice, TxLink, inputCls } from "@/components/ui";
import { CopySnippet } from "@/components/copy-snippet";
import { DOMAIN_NAMES, FEE } from "@/lib/config";
import { KIND_LABEL, ago, short, toUnits, usdc } from "@/lib/format";
import {
  explainError,
  getReferrals,
  getSeller,
  linksOf,
  prepareCall,
  prepareTrustline,
  recentPayments,
  sv,
  usdcStatus,
  type Link as RLink,
  type Payment,
  type Seller,
} from "@/lib/rillo";
import { useWallet } from "@/lib/wallet";
import { setStored, useBrowser, useOrigin, useStored } from "@/lib/client";

type Tab = "links" | "payments" | "refer" | "embed";

export function Dashboard() {
  const { address, connect, connecting, disconnect } = useWallet();
  const [state, setState] = useState<{ addr: string; seller: Seller | null; trusted: boolean } | null>(null);
  const [nonce, setNonce] = useState(0);
  const hashTab = useBrowser(() => (location.hash === "#refer" ? "refer" : null), null);
  const [picked, setTab] = useState<Tab | null>(null);
  const tab: Tab = picked ?? (hashTab as Tab | null) ?? "links";
  const reload = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    if (!address) return;
    let live = true;
    Promise.all([getSeller(address).catch(() => null), usdcStatus(address)]).then(([s, u]) => {
      if (live) setState({ addr: address, seller: s, trusted: u.trusted });
    });
    return () => {
      live = false;
    };
  }, [address, nonce]);

  // Undefined while loading the connected wallet's shop.
  const seller = state && state.addr === address ? state.seller : undefined;
  const trusted = state && state.addr === address ? state.trusted : null;

  const right = address ? (
    <button
      type="button"
      onClick={disconnect}
      className="h-12 rounded-full bg-white/[0.06] px-4 font-mono text-[13px] text-sand ring-1 ring-white/10 hover:bg-white/10"
      title="Disconnect"
    >
      {short(address, 4)}
    </button>
  ) : undefined;

  return (
    <div className="haze flex min-h-screen flex-col">
      <Nav right={right} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 pt-14 pb-24">
        {!address ? (
          <section className="mx-auto max-w-lg pt-10 text-center">
            <h1 className="text-[44px] leading-[1.02] font-light tracking-[-0.04em] text-chalk">Open your shop.</h1>
            <p className="mx-auto mt-4 max-w-sm text-[17px] leading-relaxed text-sand/80">
              Connect the Stellar wallet you want to be paid in. Rillo never asks for your keys.
            </p>
            <div className="mt-8 flex justify-center">
              <Button size="lg" onClick={() => connect()} disabled={connecting}>
                {connecting ? "Opening wallets…" : "Connect a Stellar wallet"}
              </Button>
            </div>
            <p className="mt-6 text-[14px] text-stone">
              New to Stellar? Install{" "}
              <a className="text-sand underline underline-offset-4" href="https://www.freighter.app" target="_blank" rel="noreferrer">
                Varial (formerly Freighter)
              </a>{" "}
              and switch it to testnet.
            </p>
          </section>
        ) : seller === undefined ? (
          <div className="h-80 animate-pulse rounded-[28px] bg-white/[0.04]" />
        ) : seller === null ? (
          <Onboard address={address} onDone={reload} />
        ) : (
          <>
            <header className="flex flex-wrap items-end justify-between gap-6">
              <div>
                <p className="text-[15px] text-stone">Your shop</p>
                <h1 className="mt-1 text-[44px] leading-none font-light tracking-[-0.04em] text-chalk">@{seller.handle}</h1>
              </div>
              <div className="tnum flex gap-10">
                <Stat label="Sales" value={String(seller.count)} />
                <Stat label="USDC received" value={usdc(seller.sales)} />
                <Link href={`/@${seller.handle}`} className="self-end pb-1 text-[15px] text-ember underline decoration-ember/30 underline-offset-4">
                  View your shop
                </Link>
              </div>
            </header>
            {trusted === false && <TrustBanner address={address} onDone={reload} />}
            <nav role="tablist" className="mt-10 flex gap-1 overflow-x-auto rounded-full bg-white/[0.05] p-1 sm:w-fit">
              {(
                [
                  ["links", "Links"],
                  ["payments", "Payments"],
                  ["refer", "Referrals"],
                  ["embed", "Pay button"],
                ] as [Tab, string][]
              ).map(([k, l]) => (
                <button
                  key={k}
                  role="tab"
                  aria-selected={tab === k}
                  onClick={() => setTab(k)}
                  className={`h-10 shrink-0 rounded-full px-5 text-[15px] transition ${tab === k ? "bg-chalk text-ink" : "text-sand hover:bg-white/[0.06]"}`}
                >
                  {l}
                </button>
              ))}
            </nav>
            <div className="mt-8">
              {tab === "links" && <Links address={address} onChange={reload} />}
              {tab === "payments" && <Payments address={address} />}
              {tab === "refer" && <Refer address={address} />}
              {tab === "embed" && <Embed address={address} handle={seller.handle} />}
            </div>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[28px] leading-none font-light text-chalk">{value}</p>
      <p className="mt-1.5 text-[14px] text-stone">{label}</p>
    </div>
  );
}

// ---------------- onboarding ----------------

function Onboard({ address, onDone }: { address: string; onDone: () => void }) {
  const { signAndSend } = useWallet();
  const [handle, setHandle] = useState("");
  const storedRef = useStored("rillo:ref");
  const ref = storedRef && storedRef !== address ? storedRef : null;
  const setRef = (v: null) => setStored("rillo:ref", v);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const valid = /^[a-z0-9_-]{3,20}$/.test(handle);

  return (
    <section className="mx-auto grid max-w-4xl gap-12 lg:grid-cols-[1fr_1fr]">
      <div>
        <h1 className="text-[44px] leading-[1.02] font-light tracking-[-0.04em] text-chalk">Pick your shop name.</h1>
        <p className="mt-4 max-w-sm text-[17px] leading-relaxed text-sand/80">
          It becomes your shop address and shows on every link you share. You can change it later.
        </p>
      </div>
      <form
        className="flex flex-col gap-5 rounded-[28px] border border-white/[0.08] bg-panel/80 p-7"
        onSubmit={async (e) => {
          e.preventDefault();
          setErr("");
          setBusy(true);
          try {
            const status = await usdcStatus(address);
            if (!status.exists) throw new Error("This wallet isn't active on testnet yet. Fund it with test XLM first.");
            if (!status.trusted) await signAndSend(await prepareTrustline(address));
            await signAndSend(await prepareCall(address, "register", [sv.addr(address), sv.str(handle), sv.optAddr(ref)]));
            onDone();
          } catch (e) {
            setErr(explainError(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label="Shop name" hint="3 to 20 characters: lowercase letters, numbers, - or _">
          <div className="flex items-center rounded-xl border border-white/10 bg-white/[0.04] pl-4 focus-within:border-ember/60">
            <span className="text-stone">rillo/@</span>
            <input
              autoFocus
              value={handle}
              onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ""))}
              maxLength={20}
              placeholder="studio-ada"
              className="h-12 w-full bg-transparent pr-4 text-[15px] text-chalk outline-none placeholder:text-slate"
            />
          </div>
        </Field>
        {ref && (
          <div className="flex items-center justify-between rounded-xl bg-white/[0.04] px-4 py-3 text-[14px]">
            <span className="text-stone">
              Invited by <span className="font-mono text-sand">{short(ref, 5)}</span>
            </span>
            <button type="button" onClick={() => setRef(null)} className="text-stone underline underline-offset-4 hover:text-sand">
              Remove
            </button>
          </div>
        )}
        <p className="text-[14px] leading-relaxed text-stone">
          Your wallet will ask you to sign up to two things: accepting USDC (if it doesn&apos;t yet), and creating your shop.
        </p>
        <Button type="submit" size="lg" variant="accent" disabled={!valid || busy}>
          {busy ? "Waiting for your wallet…" : "Create my shop"}
        </Button>
        {err && <Notice tone="error">{err}</Notice>}
      </form>
    </section>
  );
}

function TrustBanner({ address, onDone }: { address: string; onDone: () => void }) {
  const { signAndSend } = useWallet();
  const [err, setErr] = useState("");
  return (
    <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gold/30 bg-gold/[0.07] px-5 py-4">
      <p className="text-[15px] text-sand">Your wallet can&apos;t receive USDC yet, so payments to you would fail.</p>
      <Button
        onClick={async () => {
          try {
            await signAndSend(await prepareTrustline(address));
            onDone();
          } catch (e) {
            setErr(explainError(e));
          }
        }}
      >
        Accept USDC
      </Button>
      {err && <p className="w-full text-[14px] text-danger">{err}</p>}
    </div>
  );
}

// ---------------- links ----------------

function Links({ address, onChange }: { address: string; onChange: () => void }) {
  const [links, setLinks] = useState<RLink[] | null>(null);
  const load = useCallback(() => linksOf(address).then(setLinks).catch(() => setLinks([])), [address]);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,420px)_1fr]">
      <CreateLink
        address={address}
        onCreated={() => {
          load();
          onChange();
        }}
      />
      <section aria-label="Your links">
        {links === null ? (
          <div className="h-64 animate-pulse rounded-[24px] bg-white/[0.04]" />
        ) : links.length === 0 ? (
          <div className="rounded-[24px] border border-dashed border-white/15 p-10 text-center text-stone">
            Your links will show up here. Make your first one on the left.
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {links.map((l) => (
              <LinkRow key={l.id} link={l} onToggled={load} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function CreateLink({ address, onCreated }: { address: string; onCreated: () => void }) {
  const { signAndSend } = useWallet();
  const [kind, setKind] = useState(0);
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [price, setPrice] = useState("");
  const [customer, setCustomer] = useState("");
  const [due, setDue] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [made, setMade] = useState<number | null>(null);

  let units: bigint | null = null;
  let priceErr = "";
  try {
    units = price ? toUnits(price) : kind === 1 ? 0n : null;
    if (units !== null && units % 100000n !== 0n) priceErr = "Use at most 2 decimals.";
  } catch (e) {
    priceErr = (e as Error).message;
  }
  const ok = title.trim().length > 0 && !priceErr && units !== null && (kind === 1 || units > 0n);

  const fullNote =
    kind === 2
      ? [customer && `For ${customer}.`, due && `Due ${new Date(due).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}.`, note]
          .filter(Boolean)
          .join(" ")
      : note;

  return (
    <form
      className="flex flex-col gap-5 rounded-[28px] border border-white/[0.08] bg-panel/80 p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        setErr("");
        setBusy(true);
        try {
          const xdr = await prepareCall(address, "create_link", [
            sv.addr(address),
            sv.u32(kind),
            sv.str(title.trim()),
            sv.str(fullNote.slice(0, 280)),
            sv.i128(units!),
          ]);
          const r = await signAndSend(xdr);
          setMade(Number(r.returnValue));
          setTitle("");
          setNote("");
          setPrice("");
          setCustomer("");
          setDue("");
          onCreated();
        } catch (e) {
          setErr(explainError(e));
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2 className="text-[20px] font-medium text-chalk">New link</h2>
      <div role="radiogroup" aria-label="Link type" className="grid grid-cols-3 gap-1 rounded-2xl bg-white/[0.05] p-1">
        {["Product", "Tip jar", "Invoice"].map((l, i) => (
          <button
            key={l}
            type="button"
            role="radio"
            aria-checked={kind === i}
            onClick={() => setKind(i)}
            className={`h-10 rounded-xl text-[14px] transition ${kind === i ? "bg-chalk text-ink" : "text-sand hover:bg-white/[0.06]"}`}
          >
            {l}
          </button>
        ))}
      </div>
      <Field label={kind === 2 ? "What it's for" : kind === 1 ? "Name" : "What you're selling"}>
        <input
          className={inputCls}
          value={title}
          maxLength={64}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={kind === 2 ? "Invoice #0043 · Website build" : kind === 1 ? "Buy me a coffee" : "Logo design, 3 concepts"}
        />
      </Field>
      {kind === 2 && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Client">
            <input className={inputCls} value={customer} onChange={(e) => setCustomer(e.target.value)} placeholder="Kola Foods" />
          </Field>
          <Field label="Due">
            <input className={inputCls} type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          </Field>
        </div>
      )}
      <Field label={kind === 1 ? "Minimum (optional)" : "Price"} hint={priceErr || "In USDC. Buyers can pay from Stellar, Base, Ethereum, Arbitrum or Polygon."}>
        <div className="flex items-center rounded-xl border border-white/10 bg-white/[0.04] pr-4 focus-within:border-ember/60">
          <input
            inputMode="decimal"
            value={price}
            onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ""))}
            placeholder={kind === 1 ? "1" : "25"}
            className="tnum h-12 w-full bg-transparent px-4 text-[15px] text-chalk outline-none placeholder:text-slate"
          />
          <span className="text-stone">USDC</span>
        </div>
      </Field>
      <Field label="Details (optional)">
        <textarea
          className={`${inputCls} h-auto min-h-20 py-3`}
          value={note}
          maxLength={200}
          onChange={(e) => setNote(e.target.value)}
          placeholder="What the buyer gets, and when."
        />
      </Field>
      {units !== null && units > 0n && (
        <p className="tnum text-[14px] text-stone">
          On a {usdc(units)} sale you keep {usdc(units - (units * BigInt(FEE.bps)) / 10000n)} USDC.
        </p>
      )}
      <Button type="submit" variant="accent" size="lg" disabled={!ok || busy}>
        {busy ? "Waiting for your wallet…" : "Create link"}
      </Button>
      {err && <Notice tone="error">{err}</Notice>}
      {made !== null && (
        <Notice tone="ok">
          Link #{made} is live.{" "}
          <Link href={`/l/${made}`} className="underline underline-offset-4">
            Open it
          </Link>
        </Notice>
      )}
    </form>
  );
}

function LinkRow({ link, onToggled }: { link: RLink; onToggled: () => void }) {
  const { signAndSend, address } = useWallet();
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const url = typeof window !== "undefined" ? `${location.origin}/l/${link.id}` : `/l/${link.id}`;
  return (
    <li className={`flex flex-wrap items-center gap-4 rounded-[20px] border border-white/[0.07] bg-panel/60 p-5 ${link.active ? "" : "opacity-60"}`}>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-[13px] text-stone">
          {KIND_LABEL[link.kind]} · #{link.id}
          {!link.active && <span className="rounded-full bg-white/10 px-2 py-0.5 text-sand">{link.kind === 2 && link.paidCount > 0 ? "Paid" : "Closed"}</span>}
        </p>
        <p className="mt-1 truncate text-[17px] text-chalk">{link.title}</p>
        <p className="tnum mt-1 text-[14px] text-stone">
          {link.kind === 1 ? (link.price > 0n ? `from ${usdc(link.price)}` : "any amount") : `${usdc(link.price)} USDC`} ·{" "}
          {link.paidCount} paid · {usdc(link.total)} received
        </p>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="h-10 rounded-full bg-chalk px-4 text-[14px] font-medium text-ink hover:bg-white"
        >
          {copied ? "Copied" : "Copy link"}
        </button>
        <Link href={`/l/${link.id}`} className="h-10 rounded-full px-4 text-[14px] leading-10 text-sand ring-1 ring-white/10 hover:bg-white/[0.06]">
          Open
        </Link>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await signAndSend(await prepareCall(address!, "set_active", [sv.u64(link.id), sv.bool(!link.active)]));
              onToggled();
            } catch {
              /* wallet closed */
            } finally {
              setBusy(false);
            }
          }}
          className="h-10 rounded-full px-4 text-[14px] text-stone hover:bg-white/[0.06] hover:text-sand disabled:opacity-40"
        >
          {busy ? "…" : link.active ? "Close" : "Reopen"}
        </button>
      </div>
    </li>
  );
}

// ---------------- payments ----------------

function Payments({ address }: { address: string }) {
  const [rows, setRows] = useState<Payment[] | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    recentPayments(address).then(setRows).catch((e) => setErr(explainError(e)));
  }, [address]);

  if (err) return <Notice tone="error">{err}</Notice>;
  if (!rows) return <div className="h-64 animate-pulse rounded-[24px] bg-white/[0.04]" />;

  const net = rows.reduce((a, r) => a + r.net, 0n);
  const bySource = rows.reduce<Record<string, number>>((a, r) => {
    const k = DOMAIN_NAMES[r.source] ?? String(r.source);
    a[k] = (a[k] ?? 0) + 1;
    return a;
  }, {});

  const csv = () => {
    const head = "time,tx,link,paid_from,payer,gross_usdc,fee_usdc,referral_usdc,net_usdc\n";
    const body = rows
      .map((r) =>
        [r.ledgerClosedAt, r.txHash, r.linkId, DOMAIN_NAMES[r.source] ?? r.source, r.payer ?? "", usdc(r.gross, { exact: true }), usdc(r.fee, { exact: true }), usdc(r.referral, { exact: true }), usdc(r.net, { exact: true })]
          .map((v) => `"${String(v).replace(/,/g, "")}"`)
          .join(","),
      )
      .join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([head + body], { type: "text/csv" }));
    a.download = `rillo-payments-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="tnum flex flex-wrap gap-10">
          <Stat label="Payments, last 7 days" value={String(rows.length)} />
          <Stat label="You received" value={usdc(net)} />
          <Stat label="Paid from" value={Object.entries(bySource).map(([k, v]) => `${k} ${v}`).join(", ") || "–"} />
        </div>
        <Button variant="ghost" onClick={csv} disabled={rows.length === 0}>
          Download CSV
        </Button>
      </div>
      {rows.length === 0 ? (
        <div className="mt-8 rounded-[24px] border border-dashed border-white/15 p-10 text-center text-stone">
          No payments in the last 7 days. Share a link to get your first one.
        </div>
      ) : (
        <div className="mt-8 overflow-x-auto rounded-[24px] border border-white/[0.07]">
          <table className="tnum w-full min-w-[640px] text-left text-[14px]">
            <thead className="text-stone">
              <tr className="border-b border-white/[0.07]">
                {["When", "Link", "From", "Paid", "You got", "Transaction"].map((h) => (
                  <th key={h} className="px-5 py-3 font-normal">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-white/[0.05] last:border-0">
                  <td className="px-5 py-3 text-stone">{ago(Date.parse(r.ledgerClosedAt) / 1000)}</td>
                  <td className="px-5 py-3">#{r.linkId}</td>
                  <td className="px-5 py-3">{DOMAIN_NAMES[r.source] ?? r.source}</td>
                  <td className="px-5 py-3">{usdc(r.gross)}</td>
                  <td className="px-5 py-3 text-chalk">{usdc(r.net)}</td>
                  <td className="px-5 py-3">
                    <Link href={`/r/${r.txHash}`} className="font-mono text-[13px] text-ember underline decoration-ember/30 underline-offset-4">
                      receipt
                    </Link>{" "}
                    <span className="text-stone">·</span> <TxLink hash={r.txHash} label="explorer" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-4 text-[13px] text-stone">The network keeps about a week of payment events for quick lookups. Totals above your tabs count every sale.</p>
    </section>
  );
}

// ---------------- referrals ----------------

function Refer({ address }: { address: string }) {
  const [r, setR] = useState<{ sellers: number; earned: bigint } | null>(null);
  const url = `${useOrigin()}/?ref=${address}`;
  useEffect(() => {
    getReferrals(address).then(setR).catch(() => setR({ sellers: 0, earned: 0n }));
  }, [address]);
  return (
    <section className="grid gap-10 lg:grid-cols-[1fr_1fr]">
      <div>
        <h2 className="text-[32px] leading-tight font-light tracking-[-0.03em] text-chalk">Earn a quarter of our fee on every seller you bring.</h2>
        <p className="mt-4 max-w-md text-[16px] leading-relaxed text-sand/80">
          It&apos;s written into their shop when they sign up through your link, and paid to you inside each of their
          sales. Nothing to claim, no minimum.
        </p>
        <div className="tnum mt-8 flex gap-10">
          <Stat label="Sellers you brought" value={r ? String(r.sellers) : "–"} />
          <Stat label="USDC earned" value={r ? usdc(r.earned) : "–"} />
        </div>
      </div>
      <CopySnippet code={url} label="Your referral link" />
    </section>
  );
}

// ---------------- embed ----------------

function Embed({ address, handle }: { address: string; handle: string }) {
  const [first, setFirst] = useState<number | null>(null);
  useEffect(() => {
    linksOf(address).then((l) => setFirst(l.find((x) => x.active)?.id ?? null));
  }, [address]);
  return (
    <section className="grid gap-10 lg:grid-cols-[1fr_1.2fr]">
      <div>
        <h2 className="text-[32px] leading-tight font-light tracking-[-0.03em] text-chalk">A pay button for your own site.</h2>
        <p className="mt-4 max-w-md text-[16px] leading-relaxed text-sand/80">
          Paste this where the button should appear. Change <code className="font-mono text-[14px]">data-link</code> to any
          of your link numbers, or link to your whole shop at <span className="text-sand">/@{handle}</span>.
        </p>
      </div>
      <CopySnippet code={`<script src="https://YOUR-RILLO-SITE/embed.js"\n  data-link="${first ?? 1}" async></script>`} />
    </section>
  );
}
