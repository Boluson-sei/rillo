# Rillo

[![CI](https://github.com/Boluson-sei/rillo/actions/workflows/ci.yml/badge.svg)](https://github.com/Boluson-sei/rillo/actions/workflows/ci.yml)

**Payment links and a small shop that take USDC from any chain and pay the seller on Stellar in about a minute, for 0.75%. Rillo never holds the money.**

A seller connects a Stellar wallet, picks a shop name and makes links: a product with a price, a tip jar, or an invoice that closes once paid. A buyer opens the link and pays with USDC from a Stellar wallet, or from MetaMask on Base, Ethereum, Arbitrum or Polygon through Circle's CCTP. One Soroban contract call pays the seller, Rillo's fee and the seller's referrer at the same moment, so the contract's balance is zero before and after every payment.

Built for Stellar Hacks: Full Orbit (December 2026). Runs on **Stellar testnet**.

**Live demo: https://rillostellar.vercel.app** · example shop: https://rillostellar.vercel.app/@studio-ada · example checkout: https://rillostellar.vercel.app/l/2

## Who it's for

Freelancers, small online sellers and creators who get paid in dollars by people on different chains. Today they either ask buyers to bridge first, or pay 1.5% (Stripe stablecoin payments, limited to some US businesses) to ~2.9% + $0.30 (card checkout). Rillo is 0.75%, open to anyone, and settles into a wallet the seller controls.

## What works today

| Feature | Where |
|---|---|
| Pay a link from a Stellar wallet (one contract call, split in place) | `pay` in [contracts/checkout/src/lib.rs](contracts/checkout/src/lib.rs), UI in [web/src/app/l/[id]/pay-view.tsx](web/src/app/l/%5Bid%5D/pay-view.tsx) |
| Pay from Base Sepolia / Ethereum Sepolia / Arbitrum Sepolia / Polygon Amoy via CCTP V2: burn with Circle's forwarder hook, wait for Circle's attestation, relayer calls `settle_cctp`, the contract mints through Circle's `CctpForwarder` and splits in the same call | `settle_cctp` + [contracts/checkout/src/cctp.rs](contracts/checkout/src/cctp.rs), [web/src/lib/cctp.ts](web/src/lib/cctp.ts), [web/src/app/api/relay/route.ts](web/src/app/api/relay/route.ts) |
| Three link types: product (fixed price), tip jar (any amount above a minimum), invoice (closes once paid) | `create_link`, `KIND_*` in lib.rs |
| Shop page at `/@handle` listing a seller's open links | `register`, `by_handle`, `links_of`; [web/src/app/s/[handle]/shop.tsx](web/src/app/s/%5Bhandle%5D/shop.tsx) |
| Referral program: a referrer set at sign-up gets 25% of Rillo's fee on every sale, paid in the same transaction | `register`, `split` in lib.rs; Referrals tab in the dashboard |
| Seller dashboard: links (create, copy, close/reopen), payments from contract events with CSV export, referral link, embed code | [web/src/app/app/dashboard.tsx](web/src/app/app/dashboard.tsx) |
| Receipts read from the chain: `/r/<tx hash>` | [web/src/app/r/[hash]/receipt.tsx](web/src/app/r/%5Bhash%5D/receipt.tsx) |
| "Pay with Rillo" button for any website: one script tag | [web/public/embed.js](web/public/embed.js) |
| Fee hard-capped at 2% in contract code; referral share capped at 50% of the fee | `MAX_FEE_BPS`, `MAX_REF_SHARE_BPS` |
| A referrer can never block a sale: if their wallet can't receive USDC, their share goes to the treasury and the sale completes | `pay_referral` in lib.rs |

Contract tests: 14 passing (`cargo test`), including "contract keeps nothing" checks on every path, replay refusal, wrong-recipient and wrong-chain messages, invoices closing, and fee caps.

## On-chain (Stellar testnet)

| What | ID |
|---|---|
| Rillo contract | [`CDGAID7DT2LE4XDTNWUS6O7VCEPZT4HTM7G2G36PVDTV34FKTSNWVVYY`](https://stellar.expert/explorer/testnet/contract/CDGAID7DT2LE4XDTNWUS6O7VCEPZT4HTM7G2G36PVDTV34FKTSNWVVYY) |
| Deploy tx | [`24ec96c8…dedf`](https://stellar.expert/explorer/testnet/tx/24ec96c8dff763d0fb21ed9612e6860f8aa79991541c6e6b96537bd219dddedf) |
| Upgrade to current code (same contract ID) | [`cee7e282…8207`](https://stellar.expert/explorer/testnet/tx/cee7e2820920c1017ee6c2a2ddd17885d9e7e6decacd1da5d5a0a2f7fc808207) |
| Demo shop `@studio-ada` registered | [`1bd25f9f…e452`](https://stellar.expert/explorer/testnet/tx/1bd25f9f86aed633b2f02b8f0a6bf3d34bf1bd0e9c3e46e6c00157169b5fe452) |
| First real payment: 2 USDC on Stellar to @boluson (seller 1.985, fee 0.015) | [`a97881a7…814f`](https://stellar.expert/explorer/testnet/tx/a97881a73c874969bc3e20861cddc7c5b78cb65ae69e5dadb47fcfae2075814f) · [receipt](https://rillostellar.vercel.app/r/a97881a73c874969bc3e20861cddc7c5b78cb65ae69e5dadb47fcfae2075814f) |
| **Cross-chain payment: 3 USDC from Ethereum Sepolia → Stellar.** In one Stellar tx Circle's forwarder mints 3.000002 USDC to Rillo, and Rillo pays the seller 2.977502 and the treasury 0.0225, keeping nothing | [`f30cb7e2…ee0f`](https://stellar.expert/explorer/testnet/tx/f30cb7e21bb5ed58c3b631083e1430ac9679caa9c73d1f86407da6635fd5ee0f) · [receipt](https://rillostellar.vercel.app/r/f30cb7e21bb5ed58c3b631083e1430ac9679caa9c73d1f86407da6635fd5ee0f) |
| **Cross-chain payment: 2 USDC from Base Sepolia → Stellar** (link #11). Circle's forwarder mints 2.000002 USDC to Rillo, which pays the seller 1.985002 and the treasury 0.015 in the same tx | [`c3cb144c…0d19`](https://stellar.expert/explorer/testnet/tx/c3cb144c7a60dda15068a43dccee32d02ceddde2a9c2fd3dd44cba0b8b130d19) · [receipt](https://rillostellar.vercel.app/r/c3cb144c7a60dda15068a43dccee32d02ceddde2a9c2fd3dd44cba0b8b130d19) |
| **Cross-chain payment: 1 USDC from Arbitrum Sepolia → Stellar** (link #12). Rillo receives 1.000002 and pays the seller 0.992502 and the treasury 0.0075 in the same tx | [`b9c31e4e…0b32`](https://stellar.expert/explorer/testnet/tx/b9c31e4e85e7a0879d2f8254bf64dbde509d911bc8bd2b9be35ef51c4fda0b32) · [receipt](https://rillostellar.vercel.app/r/b9c31e4e85e7a0879d2f8254bf64dbde509d911bc8bd2b9be35ef51c4fda0b32) |
| **Cross-chain payment: 2 USDC from Polygon Amoy → Stellar** (link #13). Rillo receives 2.000001 and pays the seller 1.985001 and the treasury 0.015 in the same tx | [`db0c3e55…9b1a`](https://stellar.expert/explorer/testnet/tx/db0c3e55392d3ea7950872fc7b4a0bc2c01ebb2fc3b45434b1c194caf8889b1a) · [receipt](https://rillostellar.vercel.app/r/db0c3e55392d3ea7950872fc7b4a0bc2c01ebb2fc3b45434b1c194caf8889b1a) |
| Circle USDC (SAC) | `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA` |
| Circle CctpForwarder (Circle's) | `CA66Q2WFBND6V4UEB7RD4SAXSVIWMD6RA4X3U32ELVFGXV5PJK4T4VSZ` |

Settings at deploy: fee 75 bps (0.75%), referral share 2500 bps (25% of the fee).

## How it keeps no money

- `pay`: USDC moves payer → seller, payer → treasury, payer → referrer. It never passes through the contract.
- `settle_cctp`: checks the CCTP message is Stellar-bound and that the forwarder hook names **this contract** as recipient, reads the link id from the hook payload, calls Circle's `CctpForwarder.mint_and_forward`, measures how much arrived, and sends all of it out (seller / treasury / referrer) before returning. Money that already left another chain is never refused: a closed link or short amount still pays the seller.
- Known edge, handled in the open: anyone can call Circle's public forwarder directly with a Rillo message. That one payment would then sit in the contract unsplit. `resolve_stranded` (admin) can send it only to the seller of an existing link, and emits an event. The admin cannot touch anything else, and the fee can never exceed 2%.

## How to run

Needs Node 22.12+.

```bash
cd web
cp .env.example .env.local   # then set RELAYER_SECRET (see the file); only needed for cross-chain payments
npm install
npm run dev                  # http://localhost:3000
```

Everything reads the deployed testnet contract by default, so the shop at `/@studio-ada` and links `/l/1`–`/l/3` work right away.

To try a payment:
1. Install a Stellar wallet (Varial/Freighter, xBull, Albedo…) and switch it to testnet. Fund it with XLM from [Friendbot](https://lab.stellar.org/account/fund).
2. Get test USDC at [faucet.circle.com](https://faucet.circle.com) (Stellar testnet, or Base Sepolia / Ethereum Sepolia / Arbitrum Sepolia / Polygon Amoy for cross-chain; the EVM side also needs a little test ETH, or POL on Polygon, for gas).
3. Open `/app` to make your own shop and links, or pay `/l/2` (tip jar) from another wallet.

### Contract

Needs Rust with the `wasm32v1-none` target and Stellar CLI 30.

```bash
cargo test                         # 14 tests
stellar contract build             # target/wasm32v1-none/release/rillo_checkout.wasm
stellar contract deploy --wasm target/wasm32v1-none/release/rillo_checkout.wasm \
  --source <admin> --network testnet -- \
  --admin <admin> --treasury <treasury-with-USDC-trustline> \
  --usdc CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA \
  --forwarder CA66Q2WFBND6V4UEB7RD4SAXSVIWMD6RA4X3U32ELVFGXV5PJK4T4VSZ \
  --fee_bps 75 --ref_share_bps 2500
```

## Hosting

The web app is one Next.js project (`web/`): static pages plus one server route (`/api/relay`). Deploy it to Vercel (or any Node host) with root directory `web` and the `RELAYER_SECRET` environment variable. The relayer account only needs XLM for network fees.

## Not built yet / honest limits

- Payments list in the dashboard uses RPC events, which the network keeps for about a week. Lifetime totals per seller and per link are stored in the contract and always shown.
- Sources: Base, Ethereum, Arbitrum and Polygon testnets (all four proven end to end with real testnet payments, see above). Solana (also a CCTP chain) is not wired up yet.
- No seller webhooks yet (needs a server database).
- Testnet only. The contract is unaudited.

## License

MIT
