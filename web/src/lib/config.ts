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

export type EvmChainKey = "base" | "ethereum" | "arbitrum" | "polygon";

/** Where to get free test gas, shown when a wallet has none. */
type GasFaucet = { label: string; url: string; note: string };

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
    /** Native token that pays network fees. */
    gasToken: string;
    /** Least native balance (wei) that safely covers an approval and a burn. */
    minGas: bigint;
    /** A typical top-up that is plenty, in words. */
    gasPlenty: string;
    faucet?: GasFaucet;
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
    gasToken: "ETH",
    minGas: 300_000_000_000_000n,
    gasPlenty: "0.001 ETH",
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
    gasToken: "ETH",
    minGas: 300_000_000_000_000n,
    gasPlenty: "0.001 ETH",
    faucet: {
      label: "Sepolia PoW faucet",
      url: "https://sepolia-faucet.pk910.de",
      note: "works without a mainnet balance: keep its page open a few minutes while it earns test ETH.",
    },
  },
  arbitrum: {
    key: "arbitrum",
    name: "Arbitrum Sepolia",
    short: "Arbitrum",
    chainId: 421614,
    domain: 3,
    usdc: "0x75faf114eafb1BDbe2F0316DF893fd58CE46AA4d",
    rpc: "https://sepolia-rollup.arbitrum.io/rpc",
    explorer: "https://sepolia.arbiscan.io",
    gasToken: "ETH",
    minGas: 300_000_000_000_000n,
    gasPlenty: "0.001 ETH",
    faucet: {
      label: "Arbitrum bridge",
      url: "https://bridge.arbitrum.io/?sourceChain=sepolia&destinationChain=arbitrum-sepolia",
      note: "moves Sepolia ETH (free from the Sepolia PoW faucet) over to Arbitrum Sepolia in about 15 minutes.",
    },
  },
  polygon: {
    key: "polygon",
    name: "Polygon Amoy",
    short: "Polygon",
    chainId: 80002,
    domain: 7,
    usdc: "0x41E94Eb019C0762f9Bfcf9Fb1E58725BfB0e7582",
    rpc: "https://polygon-amoy-bor-rpc.publicnode.com",
    explorer: "https://amoy.polygonscan.com",
    gasToken: "POL",
    minGas: 50_000_000_000_000_000n,
    gasPlenty: "0.1 POL",
    faucet: {
      label: "Polygon faucet",
      url: "https://faucet.polygon.technology",
      note: "gives free test POL for Amoy.",
    },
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
