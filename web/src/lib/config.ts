import { Networks } from "@stellar/stellar-sdk";

/** Everything network-specific lives here. Testnet by default. */
export const STELLAR = {
  rpc: process.env.NEXT_PUBLIC_STELLAR_RPC ?? "https://soroban-testnet.stellar.org",
  passphrase: process.env.NEXT_PUBLIC_STELLAR_PASSPHRASE ?? Networks.TESTNET,
  explorer: "https://stellar.expert/explorer/testnet",
  name: "Stellar testnet",
};

export const RILLO_CONTRACT =
  process.env.NEXT_PUBLIC_RILLO_CONTRACT ?? "CDGAID7DT2LE4XDTNWUS6O7VCEPZT4HTM7G2G36PVDTV34FKTSNWVVYY";

/** Circle USDC on Stellar testnet (classic asset + its Stellar Asset Contract). */
export const USDC = {
  code: "USDC",
  issuer: "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5",
  sac: "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
  decimals: 7,
};

/** Any funded testnet account works as the source for read-only simulations. */
export const READ_SOURCE =
  process.env.NEXT_PUBLIC_READ_SOURCE ?? "GCBCI4G2CTQZHM2N6RKTQUOMJNLM6XES3ZLJ7O6LCOTJJZUORQFM6XFG";

/** Circle CCTP V2. Stellar is domain 27; mint goes through Circle's CctpForwarder. */
export const CCTP = {
  stellarDomain: 27,
  forwarder: "CA66Q2WFBND6V4UEB7RD4SAXSVIWMD6RA4X3U32ELVFGXV5PJK4T4VSZ",
  tokenMessengerV2: "0x8FE6B999Dc680CcFDD5Bf7EB0974218be2542DAA" as const,
  iris: "https://iris-api-sandbox.circle.com",
  /** 1000 = fast transfer (small Circle fee, seconds), 2000 = standard (free, minutes). */
  fastFinality: 1000,
};

export type EvmChainKey = "base" | "ethereum";

export const EVM_CHAINS: Record<
  EvmChainKey,
  {
    key: EvmChainKey;
    name: string;
    short: string;
    chainId: number;
    domain: number;
    usdc: `0x${string}`;
    rpc: string;
    explorer: string;
  }
> = {
  base: {
    key: "base",
    name: "Base Sepolia",
    short: "Base",
    chainId: 84532,
    domain: 6,
    usdc: "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
    rpc: "https://sepolia.base.org",
    explorer: "https://sepolia.basescan.org",
  },
  ethereum: {
    key: "ethereum",
    name: "Ethereum Sepolia",
    short: "Ethereum",
    chainId: 11155111,
    domain: 0,
    usdc: "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238",
    rpc: "https://ethereum-sepolia-rpc.publicnode.com",
    explorer: "https://sepolia.etherscan.io",
  },
};

/** CCTP domain → readable chain name, for receipts and the dashboard. */
export const DOMAIN_NAMES: Record<number, string> = {
  0: "Ethereum",
  1: "Avalanche",
  2: "OP",
  3: "Arbitrum",
  5: "Solana",
  6: "Base",
  7: "Polygon",
  27: "Stellar",
};

export const FEE = { bps: 75, refShareBps: 2500 };

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "";
