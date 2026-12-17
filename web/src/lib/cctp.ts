/**
 * Paying a Rillo link from an EVM chain with Circle CCTP V2.
 *
 * The burn sends USDC to Circle's CctpForwarder on Stellar (as both
 * mintRecipient and destinationCaller, as Circle requires), with a hook that
 * names the Rillo contract as the final recipient and carries the link id.
 * Rillo's `settle_cctp` then mints and splits it in one Stellar transaction.
 */
import { StrKey } from "@stellar/stellar-sdk";
import {
  createPublicClient,
  createWalletClient,
  custom,
  fallback,
  http,
  parseAbi,
  toHex,
  type EIP1193Provider,
} from "viem";
import { arbitrumSepolia, baseSepolia, polygonAmoy, sepolia, type Chain } from "viem/chains";
import { CCTP, EVM_CHAINS, RILLO_CONTRACT, type EvmChainKey } from "./config";

// Our own RPCs, so "add this network" in the wallet never points at a dead default endpoint.
const withRpc = (c: Chain, key: EvmChainKey): Chain => ({ ...c, rpcUrls: { default: { http: [EVM_CHAINS[key].rpc] } } });
const VIEM_CHAIN: Record<EvmChainKey, Chain> = {
  base: withRpc(baseSepolia, "base"),
  ethereum: withRpc(sepolia, "ethereum"),
  arbitrum: withRpc(arbitrumSepolia, "arbitrum"),
  polygon: withRpc(polygonAmoy, "polygon"),
};

const erc20 = parseAbi([
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
]);

const tokenMessenger = parseAbi([
  "function depositForBurnWithHook(uint256 amount, uint32 destinationDomain, bytes32 mintRecipient, address burnToken, bytes32 destinationCaller, uint256 maxFee, uint32 minFinalityThreshold, bytes hookData)",
]);

/** 32 bytes of a Stellar C-address, as hex for an EVM bytes32. */
export function contractBytes32(c: string): `0x${string}` {
  return toHex(StrKey.decodeContract(c));
}

/** Forwarder hook: 24 zero bytes | u32 version 0 | u32 length | recipient strkey | link id (u64 BE). */
export function hookData(linkId: number, recipient = RILLO_CONTRACT): `0x${string}` {
  const strkey = new TextEncoder().encode(recipient);
  const out = new Uint8Array(32 + strkey.length + 8);
  const view = new DataView(out.buffer);
  view.setUint32(24, 0);
  view.setUint32(28, strkey.length);
  out.set(strkey, 32);
  view.setBigUint64(32 + strkey.length, BigInt(linkId));
  return toHex(out);
}

/** Circle's fast-transfer fee for this route, in basis points (may be fractional). */
export async function fastFeeBps(chain: EvmChainKey): Promise<number> {
  try {
    const r = await fetch(`${CCTP.iris}/v2/burn/USDC/fees/${EVM_CHAINS[chain].domain}/${CCTP.stellarDomain}`);
    const rows = (await r.json()) as { finalityThreshold: number; minimumFee: number }[];
    return rows.find((x) => x.finalityThreshold === CCTP.fastFinality)?.minimumFee ?? 1;
  } catch {
    return 1;
  }
}

/**
 * How much to burn (6 decimals) so that `target6` reaches Stellar after
 * Circle's fast fee, and the maxFee to allow.
 */
export function burnAmounts(target6: bigint, feeBps: number): { amount: bigint; maxFee: bigint } {
  const bps = BigInt(Math.ceil(feeBps * 100)); // in 1/100 bps
  const fee = (target6 * bps + 1_000_000n - 1n) / (1_000_000n - bps) + 1n;
  return { amount: target6 + fee, maxFee: fee };
}

function provider(): EIP1193Provider {
  const eth = (globalThis as { ethereum?: EIP1193Provider }).ethereum;
  if (!eth) throw new Error("No EVM wallet found. Install MetaMask (or another browser wallet) to pay from Base, Ethereum, Arbitrum or Polygon.");
  return eth;
}

export async function connectEvm(chain: EvmChainKey) {
  const c = VIEM_CHAIN[chain];
  const wallet = createWalletClient({ chain: c, transport: custom(provider()) });
  const [account] = await wallet.requestAddresses();
  try {
    await wallet.switchChain({ id: c.id });
  } catch {
    await wallet.addChain({ chain: c });
    await wallet.switchChain({ id: c.id });
  }
  const pub = reader(chain);
  const [balance, gas] = await Promise.all([
    pub.readContract({ address: EVM_CHAINS[chain].usdc, abi: erc20, functionName: "balanceOf", args: [account] }),
    pub.getBalance({ address: account }),
  ]);
  return { account, balance, gas };
}

export type BurnStep = "approve" | "burn" | "attest" | "settle" | "done";

/** What's happening inside a step: waiting for the wallet, or for the chain (with the tx hash). */
export type StepInfo = { wait: "wallet" } | { wait: "chain"; hash: string };

/** Reads through the wallet's own connection first (most reliable), then a public RPC. */
function reader(chain: EvmChainKey) {
  return createPublicClient({
    chain: VIEM_CHAIN[chain],
    transport: fallback([custom(provider()), http(EVM_CHAINS[chain].rpc)]),
    pollingInterval: 3_000,
  });
}

/**
 * Fee caps with real headroom: 3x the current base fee plus the tip. Testnet base
 * fees (Arbitrum especially) move while the wallet window is open, and a cap that
 * is only a little above the base fee gets refused. Only the actual fee is charged.
 */
async function fees(chain: EvmChainKey): Promise<{ maxFeePerGas: bigint; maxPriorityFeePerGas: bigint } | object> {
  try {
    const pub = reader(chain);
    const [block, tip] = await Promise.all([pub.getBlock(), pub.estimateMaxPriorityFeePerGas().catch(() => 0n)]);
    if (block.baseFeePerGas == null) return {};
    return { maxFeePerGas: block.baseFeePerGas * 3n + tip, maxPriorityFeePerGas: tip };
  } catch {
    return {};
  }
}

async function confirmed(chain: EvmChainKey, hash: `0x${string}`, what: string) {
  try {
    const r = await reader(chain).waitForTransactionReceipt({ hash, timeout: 240_000 });
    if (r.status !== "success") throw new Error(`The ${what} transaction failed on ${EVM_CHAINS[chain].name}.`);
  } catch (e) {
    if (e instanceof Error && /timed out|timeout/i.test(e.message)) {
      throw new Error(
        `${EVM_CHAINS[chain].name} hasn't confirmed the ${what} transaction after 4 minutes. Check it in MetaMask's Activity tab, then try again.`,
      );
    }
    throw e;
  }
}

/** MetaMask error 4100: this site may not use that account, or that network. */
export function isUnauthorized(e: unknown): boolean {
  let x: unknown = e;
  for (let i = 0; i < 8 && x; i++) {
    if ((x as { code?: number }).code === 4100) return true;
    x = (x as { cause?: unknown }).cause;
  }
  return /not been authorized by the user/i.test(e instanceof Error ? e.message : String(e));
}

/**
 * Approve (if needed) and burn on the EVM chain. Returns the burn tx hash.
 * If the wallet says this site isn't allowed to use the account or network
 * (common after paying from another chain or switching accounts), it opens the
 * wallet's permission screen once and starts over; a finished approval is reused.
 */
export async function burn(
  chain: EvmChainKey,
  linkId: number,
  amount: bigint,
  maxFee: bigint,
  onStep: (s: BurnStep, info?: StepInfo) => void,
): Promise<`0x${string}`> {
  try {
    return await burnOnce(chain, linkId, amount, maxFee, onStep);
  } catch (e) {
    if (!isUnauthorized(e)) throw e;
    onStep("approve", { wait: "wallet" });
    await provider().request({ method: "wallet_requestPermissions", params: [{ eth_accounts: {} }] });
    return burnOnce(chain, linkId, amount, maxFee, onStep);
  }
}

async function burnOnce(
  chain: EvmChainKey,
  linkId: number,
  amount: bigint,
  maxFee: bigint,
  onStep: (s: BurnStep, info?: StepInfo) => void,
): Promise<`0x${string}`> {
  const cfg = EVM_CHAINS[chain];
  const c = VIEM_CHAIN[chain];
  const wallet = createWalletClient({ chain: c, transport: custom(provider()) });
  const [account] = await wallet.requestAddresses();
  if ((await wallet.getChainId()) !== c.id) {
    try {
      await wallet.switchChain({ id: c.id });
    } catch {
      await wallet.addChain({ chain: c });
      await wallet.switchChain({ id: c.id });
    }
  }

  const allowance = await reader(chain).readContract({
    address: cfg.usdc,
    abi: erc20,
    functionName: "allowance",
    args: [account, CCTP.tokenMessengerV2],
  });
  if (allowance < amount) {
    onStep("approve", { wait: "wallet" });
    const h = await wallet.writeContract({
      ...(await fees(chain)),
      account,
      chain: c,
      address: cfg.usdc,
      abi: erc20,
      functionName: "approve",
      args: [CCTP.tokenMessengerV2, amount],
    });
    onStep("approve", { wait: "chain", hash: h });
    await confirmed(chain, h, "approval");
  }

  onStep("burn", { wait: "wallet" });
  const forwarder = contractBytes32(CCTP.forwarder);
  const hash = await wallet.writeContract({
    ...(await fees(chain)),
    account,
    chain: c,
    address: CCTP.tokenMessengerV2,
    abi: tokenMessenger,
    functionName: "depositForBurnWithHook",
    args: [amount, CCTP.stellarDomain, forwarder, cfg.usdc, forwarder, maxFee, CCTP.fastFinality, hookData(linkId)],
  });
  onStep("burn", { wait: "chain", hash });
  await confirmed(chain, hash, "payment");
  return hash;
}

/** Polls Circle's attestation service until the message is signed. */
export async function waitForAttestation(
  chain: EvmChainKey,
  burnTx: string,
  signal?: AbortSignal,
): Promise<{ message: string; attestation: string }> {
  const url = `${CCTP.iris}/v2/messages/${EVM_CHAINS[chain].domain}?transactionHash=${burnTx}`;
  for (let i = 0; i < 400; i++) {
    if (signal?.aborted) throw new Error("Stopped.");
    try {
      const r = await fetch(url);
      if (r.ok) {
        const j = (await r.json()) as { messages?: { status: string; message: string; attestation: string }[] };
        const m = j.messages?.[0];
        if (m && m.status === "complete" && m.attestation && m.attestation !== "PENDING" && m.message !== "0x") {
          return { message: m.message, attestation: m.attestation };
        }
      }
    } catch {
      /* keep polling */
    }
    await new Promise((res) => setTimeout(res, 3000));
  }
  throw new Error("Circle hasn't signed this transfer yet. Keep this page open, or come back with the burn hash.");
}
