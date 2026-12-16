/**
 * Talking to the Rillo contract over Stellar RPC: reads (simulation only),
 * building transactions for a wallet to sign, submitting, and reading events.
 * Works in the browser and on the server.
 */
import {
  Account,
  Address,
  BASE_FEE,
  Contract,
  Operation,
  Asset,
  Horizon,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  StrKey,
  xdr,
} from "@stellar/stellar-sdk";
import { READ_SOURCE, RILLO_CONTRACT, STELLAR, USDC } from "./config";

export const server = new rpc.Server(STELLAR.rpc);
const contract = new Contract(RILLO_CONTRACT);

export type Link = {
  id: number;
  seller: string;
  kind: number;
  title: string;
  note: string;
  price: bigint;
  active: boolean;
  paidCount: number;
  total: bigint;
  created: number;
};

export type Seller = {
  handle: string;
  referrer: string | null;
  sales: bigint;
  count: number;
  joined: number;
};

export type Payment = {
  id: string;
  txHash: string;
  ledgerClosedAt: string;
  linkId: number;
  seller: string;
  payer: string | null;
  source: number;
  gross: bigint;
  fee: bigint;
  referral: bigint;
  net: bigint;
};

/** Contract error codes → words a person can act on. Mirrors `Error` in lib.rs. */
const ERRORS: Record<number, string> = {
  1: "Rillo is already set up.",
  2: "Rillo is not set up on this network yet.",
  3: "That fee is above Rillo's hard cap.",
  4: "Handles are 3 to 20 characters: lowercase letters, numbers, - or _.",
  5: "That handle is taken. Try another.",
  6: "You can't refer yourself.",
  7: "Titles are 1 to 64 characters and notes up to 280.",
  8: "Enter a price above zero.",
  9: "This link doesn't exist.",
  10: "This link is closed. Ask the seller for a new one.",
  11: "The amount doesn't match this link's price.",
  12: "Set up your shop before creating links.",
  13: "That payment message isn't a Stellar-bound USDC transfer.",
  14: "That payment wasn't sent to Rillo.",
  15: "No USDC arrived from Circle for this payment.",
  16: "You've reached 200 links. Close some first.",
  17: "Unknown link type.",
};

export function explainError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  const m = msg.match(/Error\(Contract, #(\d+)\)/);
  if (m && ERRORS[+m[1]]) return ERRORS[+m[1]];
  if (/trustline|TrustLine|#13\b.*balance|resulting balance is not within/i.test(msg))
    return "That account can't hold USDC yet, or doesn't have enough. Add USDC to the wallet first.";
  if (/balance is not sufficient|insufficient/i.test(msg)) return "Not enough USDC in this wallet.";
  if (/User declined|rejected|denied/i.test(msg)) return "You closed the wallet without signing.";
  return msg.length > 220 ? msg.slice(0, 220) + "…" : msg;
}

// ---------- ScVal helpers ----------

export const sv = {
  addr: (a: string) => new Address(a).toScVal(),
  optAddr: (a?: string | null) => (a ? new Address(a).toScVal() : xdr.ScVal.scvVoid()),
  str: (s: string) => nativeToScVal(s, { type: "string" }),
  u32: (n: number) => nativeToScVal(n, { type: "u32" }),
  u64: (n: number | bigint) => nativeToScVal(BigInt(n), { type: "u64" }),
  i128: (n: bigint) => nativeToScVal(n, { type: "i128" }),
  bool: (b: boolean) => nativeToScVal(b),
  bytes: (b: Uint8Array) => xdr.ScVal.scvBytes(Buffer.from(b)),
};

// ---------- reads ----------

async function read<T = unknown>(method: string, ...args: xdr.ScVal[]): Promise<T> {
  const tx = new TransactionBuilder(new Account(READ_SOURCE, "0"), {
    fee: BASE_FEE,
    networkPassphrase: STELLAR.passphrase,
  })
    .addOperation(contract.call(method, ...args))
    .setTimeout(30)
    .build();
  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) throw new Error(sim.error);
  if (!sim.result) throw new Error("No result from the network.");
  return scValToNative(sim.result.retval) as T;
}

type RawLink = {
  id: bigint;
  seller: string;
  kind: number;
  title: string;
  note: string;
  price: bigint;
  active: boolean;
  paid_count: number;
  total: bigint;
  created: bigint;
};

const toLink = (r: RawLink): Link => ({
  id: Number(r.id),
  seller: r.seller,
  kind: r.kind,
  title: r.title,
  note: r.note,
  price: BigInt(r.price),
  active: r.active,
  paidCount: r.paid_count,
  total: BigInt(r.total),
  created: Number(r.created),
});

export async function getLink(id: number): Promise<Link | null> {
  try {
    return toLink(await read<RawLink>("link", sv.u64(id)));
  } catch (e) {
    if (/#9\b/.test(String(e))) return null;
    throw e;
  }
}

export async function linksOf(seller: string): Promise<Link[]> {
  const raw = await read<RawLink[]>("links_of", sv.addr(seller));
  return raw.map(toLink).sort((a, b) => b.id - a.id);
}

export async function getSeller(seller: string): Promise<Seller | null> {
  const r = await read<null | {
    handle: string;
    referrer?: string | null;
    sales: bigint;
    count: number;
    joined: bigint;
  }>("seller", sv.addr(seller));
  if (!r) return null;
  return {
    handle: r.handle,
    referrer: r.referrer ?? null,
    sales: BigInt(r.sales),
    count: r.count,
    joined: Number(r.joined),
  };
}

export async function byHandle(handle: string): Promise<string | null> {
  return (await read<string | null>("by_handle", sv.str(handle))) ?? null;
}

export async function getReferrals(addr: string): Promise<{ sellers: number; earned: bigint }> {
  const r = await read<{ sellers: number; earned: bigint }>("referrals", sv.addr(addr));
  return { sellers: r.sellers, earned: BigInt(r.earned) };
}

export async function linkCount(): Promise<number> {
  return Number(await read<bigint>("link_count"));
}

// ---------- writes ----------

/** Builds and prepares (simulates + adds footprint/fees) a contract call. Returns XDR to sign. */
export async function prepareCall(source: string, method: string, args: xdr.ScVal[]): Promise<string> {
  const account = await server.getAccount(source);
  const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: STELLAR.passphrase })
    .addOperation(contract.call(method, ...args))
    .setTimeout(120)
    .build();
  const prepared = await server.prepareTransaction(tx);
  return prepared.toXDR();
}

/** Submits a signed transaction and waits until it's in a ledger. Returns the hash. */
export async function submit(signedXdr: string): Promise<{ hash: string; returnValue?: unknown }> {
  const tx = TransactionBuilder.fromXDR(signedXdr, STELLAR.passphrase);
  const sent = await server.sendTransaction(tx);
  if (sent.status === "ERROR") {
    throw new Error("The network refused the transaction. Check your XLM balance for fees and try again.");
  }
  for (let i = 0; i < 40; i++) {
    const got = await server.getTransaction(sent.hash);
    if (got.status === rpc.Api.GetTransactionStatus.SUCCESS) {
      return {
        hash: sent.hash,
        returnValue: got.returnValue ? scValToNative(got.returnValue) : undefined,
      };
    }
    if (got.status === rpc.Api.GetTransactionStatus.FAILED) {
      throw new Error("The transaction failed on-chain. Nothing was charged except the network fee.");
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error(`Still waiting for ${sent.hash}. Check it on the explorer.`);
}

// ---------- USDC balance and trustline (classic accounts) ----------

const horizon = new Horizon.Server(
  STELLAR.passphrase.startsWith("Public") ? "https://horizon.stellar.org" : "https://horizon-testnet.stellar.org",
);

export async function usdcStatus(addr: string): Promise<{ exists: boolean; trusted: boolean; balance: bigint }> {
  try {
    const acc = await horizon.loadAccount(addr);
    const line = acc.balances.find(
      (b) => "asset_code" in b && b.asset_code === USDC.code && "asset_issuer" in b && b.asset_issuer === USDC.issuer,
    );
    if (!line) return { exists: true, trusted: false, balance: 0n };
    const [w, f = ""] = line.balance.split(".");
    return { exists: true, trusted: true, balance: BigInt(w) * 10n ** 7n + BigInt(f.padEnd(7, "0")) };
  } catch {
    return { exists: false, trusted: false, balance: 0n };
  }
}

/** A classic changeTrust so a wallet can receive and hold USDC. */
export async function prepareTrustline(source: string): Promise<string> {
  const account = await server.getAccount(source);
  return new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: STELLAR.passphrase })
    .addOperation(Operation.changeTrust({ asset: new Asset(USDC.code, USDC.issuer) }))
    .setTimeout(120)
    .build()
    .toXDR();
}

// ---------- payments (events) ----------

const PAID = xdr.ScVal.scvSymbol("paid").toXDR("base64");

function toPayment(e: { id: string; txHash: string; ledgerClosedAt: string; topic: xdr.ScVal[]; value: xdr.ScVal }): Payment {
  const v = scValToNative(e.value) as {
    payer?: string | null;
    source: number;
    gross: bigint;
    fee: bigint;
    referral: bigint;
    net: bigint;
  };
  return {
    id: e.id,
    txHash: e.txHash,
    ledgerClosedAt: e.ledgerClosedAt,
    linkId: Number(scValToNative(e.topic[1])),
    seller: scValToNative(e.topic[2]) as string,
    payer: v.payer ?? null,
    source: Number(v.source),
    gross: BigInt(v.gross),
    fee: BigInt(v.fee),
    referral: BigInt(v.referral),
    net: BigInt(v.net),
  };
}

/** Recent payments (RPC keeps about a week of events). Optionally for one seller. */
export async function recentPayments(seller?: string): Promise<Payment[]> {
  const latest = await server.getLatestLedger();
  const topics = [[PAID, "*", seller ? sv.addr(seller).toXDR("base64") : "*"]];
  let start = Math.max(1, latest.sequence - 17280 * 7);
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const out: Payment[] = [];
      let cursor: string | undefined;
      for (let page = 0; page < 10; page++) {
        const res = await server.getEvents(
          cursor
            ? { filters: [{ type: "contract", contractIds: [RILLO_CONTRACT], topics }], cursor, limit: 200 }
            : { filters: [{ type: "contract", contractIds: [RILLO_CONTRACT], topics }], startLedger: start, limit: 200 },
        );
        out.push(...res.events.map(toPayment));
        if (res.events.length < 200) break;
        cursor = res.cursor;
      }
      return out.reverse();
    } catch (e) {
      const m = String(e).match(/ledger range:? (\d+) - (\d+)/i) ?? String(e).match(/(\d{5,}) - (\d{5,})/);
      if (!m) throw e;
      start = Number(m[1]) + 1;
    }
  }
  return [];
}

/** Reads one transaction and returns the Rillo payment inside it, if any. */
export async function paymentInTx(hash: string): Promise<(Payment & { ledger: number }) | null> {
  const tx = await server.getTransaction(hash);
  if (tx.status !== rpc.Api.GetTransactionStatus.SUCCESS) return null;
  for (const opEvents of tx.events?.contractEventsXdr ?? []) {
    for (const ev of opEvents) {
      if (!ev.contractId) continue;
      if (StrKey.encodeContract(Buffer.from(ev.contractId.toBytes())) !== RILLO_CONTRACT) continue;
      const { topics, data } = ev.body.v0;
      if (topics.length < 3 || scValToNative(topics[0]) !== "paid") continue;
      return {
        ...toPayment({
          id: hash,
          txHash: hash,
          ledgerClosedAt: new Date(tx.createdAt * 1000).toISOString(),
          topic: topics,
          value: data,
        }),
        ledger: tx.ledger,
      };
    }
  }
  return null;
}
