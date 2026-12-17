# Testing Rillo end to end (testnet, free)

Everything here uses test money with no value. It takes about 15 minutes the first time.

You need two things: a **Stellar wallet** (to run a shop and to pay on Stellar) and, for the cross-chain payment, **MetaMask** (to pay from Base Sepolia).

## 1. Stellar wallet with test XLM

1. Install **Varial** (formerly Freighter) from https://www.freighter.app as a browser extension. Create a new wallet and write down the recovery phrase.
2. In the extension: settings (gear) → **Network** → choose **Test Net**.
3. Get free test XLM (it pays network fees): on the account screen press **Fund with Friendbot**. If you don't see it, open https://lab.stellar.org/account/fund, paste your address (starts with `G`) and press **Get lumens**.

You now have 10,000 test XLM.

## 2. Open your shop (this also lets your wallet hold USDC)

1. Open the Rillo site → **Open Rillo** → **Connect a Stellar wallet** → pick Varial.
2. Choose a shop name and press **Create my shop**. Your wallet asks you to sign twice:
   - **Accept USDC** (a "trustline": without it, a Stellar account can't hold USDC, and the faucet below will fail),
   - **create your shop**.
3. Make a link, for example a Product for 2 USDC.

## 3. Test USDC on Stellar

1. Go to https://faucet.circle.com
2. Pick **USDC**, network **Stellar Testnet**, paste your `G…` address, solve the captcha and press **Send**. You get a few test USDC. The faucet limits requests per address (a few per day; the exact limit is shown on the page). If Stellar isn't listed there, use Circle's Developer Console faucet instead (needs a free Circle developer account): https://developers.circle.com/w3s/developer-console-faucet
3. If it says the account can't receive USDC, step 2 (Accept USDC) hasn't happened yet.

## 4. Pay on Stellar

Open any link (yours, or the demo tip jar at `/l/2`), choose **Stellar**, connect, and press **Pay**. You land on a receipt read from the chain showing the seller, fee and referrer split. To see it as a seller, use a second Varial account (Varial → add account), give it XLM and USDC the same way, and pay your own shop's link from it.

## 5. Pay from Base (cross-chain, the main demo)

1. Install **MetaMask** (https://metamask.io) and create a wallet. The Rillo page adds the **Base Sepolia** network for you when you press "Connect wallet on Base".
2. **Test USDC on Base Sepolia:** https://faucet.circle.com → USDC → **Base Sepolia** → paste your MetaMask address (`0x…`) → Send.
3. **A little Base Sepolia ETH for gas** (0.01 is plenty). Any one of these:
   - Coinbase Developer Platform faucet: https://portal.cdp.coinbase.com/products/faucet (sign in, choose Base Sepolia, ETH)
   - Alchemy: https://www.alchemy.com/faucets/base-sepolia (may ask for a free Alchemy account)
   - More options (thirdweb, QuickNode, Chainstack): https://docs.base.org/base-chain/tools/network-faucets
4. On a Rillo link choose **Base**, press **Connect wallet on Base**, then **Pay from Base**. MetaMask asks twice: allow USDC, then send. The page then waits for Circle to confirm (usually under a minute) and finishes the payment on Stellar. You end on the receipt, which says **Paid from Base**.

**Other chains:** Ethereum, Arbitrum and Polygon work the same way. Pick them on the link and get USDC for that chain at faucet.circle.com. Gas: Sepolia ETH from https://sepolia-faucet.pk910.de (no mainnet balance needed), Arbitrum Sepolia ETH by bridging that Sepolia ETH at https://bridge.arbitrum.io, Polygon Amoy POL from https://faucet.polygon.technology.

If you close the page halfway, open the same link again and choose Base: it offers **Finish this payment**, so nothing is lost or paid twice.

## What to collect for the submission

After each payment, copy the receipt's transaction hash (bottom of the receipt, or the Payments tab in your dashboard) into the README's on-chain table: one Stellar payment and one Base → Stellar payment.
