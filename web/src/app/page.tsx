import { Button, Footer, Nav } from "@/components/ui";
import { RillDemo } from "@/components/rill-demo";
import { FeeSlider } from "@/components/fee-slider";
import { LiveStats } from "@/components/live-stats";
import { CopySnippet } from "@/components/copy-snippet";
import { RILLO_CONTRACT, STELLAR } from "@/lib/config";

export default function Home() {
  return (
    <>
      <div className="riverlight pb-24">
        <Nav />
        <section className="mx-auto max-w-6xl px-6 pt-20 sm:pt-28">
          <div className="grid gap-10 lg:grid-cols-[1.35fr_1fr] lg:items-end">
            <h1 className="text-[52px] leading-[0.98] font-light tracking-[-0.045em] text-foam sm:text-[84px]">
              Get paid from
              <br />
              any chain.
            </h1>
            <div className="flex flex-col gap-6 lg:pb-3">
              <p className="max-w-md text-[18px] leading-relaxed text-mist/85">
                Share one link. Your buyer pays in USDC from Ethereum, Base or Stellar, and it lands in your
                Stellar wallet about a minute later. 0.75% per sale, and Rillo never holds your money.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button href="/app" size="lg">
                  Create your first link
                </Button>
                <Button href="/@studio-ada" size="lg" variant="ghost">
                  See an example shop
                </Button>
              </div>
            </div>
          </div>
          <div className="mt-16 rounded-[32px] border border-white/[0.08] bg-deep/60 p-5 backdrop-blur sm:p-8">
            <RillDemo />
          </div>
        </section>
      </div>

      <LiveStats />

      {/* How it works: a real sequence, so it's numbered */}
      <section id="how" className="bg-mist text-riverbed">
        <div className="mx-auto max-w-6xl px-6 py-24">
          <h2 className="max-w-2xl text-[40px] leading-[1.05] font-light tracking-[-0.035em] sm:text-[52px]">
            A link for whatever you sell.
          </h2>
          <ol className="mt-12 grid gap-10 md:grid-cols-3">
            {[
              ["Set up your shop", "Connect a Stellar wallet and pick a handle. Your shop lives at rillo/@yourname."],
              ["Make a link", "A product with a price, a tip jar that takes any amount, or an invoice that closes once paid."],
              ["Share it, get paid", "Buyers pay from the chain they already use. You get USDC on Stellar with a receipt anyone can check."],
            ].map(([t, d], i) => (
              <li key={t} className="flex gap-4">
                <span className="tnum mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-riverbed text-[14px] text-foam">
                  {i + 1}
                </span>
                <div>
                  <h3 className="text-[19px] font-medium">{t}</h3>
                  <p className="mt-2 text-[16px] leading-relaxed text-slate">{d}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-16 grid gap-5 lg:grid-cols-[1.2fr_1fr_1fr]">
            <article className="rounded-[28px] bg-riverbed p-7 text-foam">
              <p className="text-[14px] text-stone">Product</p>
              <h3 className="mt-10 text-[24px] font-light tracking-[-0.02em]">Logo design, 3 concepts</h3>
              <p className="mt-2 max-w-sm text-[15px] leading-relaxed text-stone">
                Three logo directions and one round of edits. Delivered in 5 days.
              </p>
              <div className="mt-8 flex items-center justify-between">
                <span className="tnum text-[28px] font-light">25.00 USDC</span>
                <span className="rounded-full bg-foam px-4 py-2 text-[14px] font-medium text-riverbed">Pay</span>
              </div>
            </article>
            <article className="rounded-[28px] border border-riverbed/10 bg-foam p-7">
              <p className="text-[14px] text-slate">Tip jar</p>
              <h3 className="mt-10 text-[24px] font-light tracking-[-0.02em]">Buy me a coffee</h3>
              <div className="mt-6 flex flex-wrap gap-2">
                {["3", "5", "10", "Other"].map((v) => (
                  <span key={v} className="tnum rounded-full border border-riverbed/15 px-4 py-2 text-[15px]">
                    {v === "Other" ? v : `$${v}`}
                  </span>
                ))}
              </div>
            </article>
            <article className="rounded-[28px] border border-dashed border-riverbed/25 p-7">
              <p className="text-[14px] text-slate">Invoice</p>
              <h3 className="mt-10 text-[24px] font-light tracking-[-0.02em]">#0042, Brand refresh</h3>
              <dl className="tnum mt-5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-[15px]">
                <dt className="text-slate">For</dt>
                <dd>Kola Foods</dd>
                <dt className="text-slate">Due</dt>
                <dd>31 Dec 2026</dd>
                <dt className="text-slate">Amount</dt>
                <dd>150.00 USDC</dd>
              </dl>
              <p className="mt-5 text-[14px] text-slate">Closes by itself once paid.</p>
            </article>
          </div>
        </div>
      </section>

      {/* One transaction */}
      <section className="mx-auto max-w-6xl px-6 py-24">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.1fr] lg:items-center">
          <div>
            <h2 className="text-[40px] leading-[1.05] font-light tracking-[-0.035em] text-foam sm:text-[52px]">
              Your money never sits with us.
            </h2>
            <p className="mt-6 max-w-md text-[17px] leading-relaxed text-mist/80">
              Every payment is split inside one Stellar transaction: you, Rillo and your referrer are paid at the
              same moment. There is no Rillo balance to hack and no payout to wait for.
            </p>
            <ul className="mt-8 flex flex-col gap-3 text-[16px] text-mist/90">
              <li className="flex gap-3">
                <Tick /> The fee can never go above 2%. That limit is in the contract code.
              </li>
              <li className="flex gap-3">
                <Tick /> Nobody at Rillo can move a seller&apos;s money.
              </li>
              <li className="flex gap-3">
                <Tick /> Links, shops and payments are on-chain, so receipts don&apos;t depend on us.
              </li>
            </ul>
          </div>
          <SplitPicture />
        </div>
      </section>

      <section id="fees" className="mx-auto max-w-6xl px-6 pb-24">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.4fr] lg:items-start">
          <div>
            <h2 className="text-[40px] leading-[1.05] font-light tracking-[-0.035em] text-foam sm:text-[52px]">
              Half what stablecoin checkouts charge.
            </h2>
            <p className="mt-6 max-w-sm text-[17px] leading-relaxed text-mist/80">
              One price: 0.75% of each sale, taken when the sale happens. No monthly fee, no payout fee. Circle&apos;s
              small fast-transfer fee on cross-chain payments is shown to the buyer before they pay.
            </p>
          </div>
          <FeeSlider />
        </div>
      </section>

      <section id="refer" className="bg-deep">
        <div className="mx-auto grid max-w-6xl gap-12 px-6 py-24 lg:grid-cols-2 lg:items-center">
          <h2 className="text-[40px] leading-[1.05] font-light tracking-[-0.035em] text-foam sm:text-[52px]">
            Bring a seller. Earn on every sale they make.
          </h2>
          <div className="flex flex-col gap-6 text-[17px] leading-relaxed text-mist/85">
            <p>
              Share your referral link. Anyone who opens a shop through it sends you a quarter of Rillo&apos;s fee
              on every sale, for as long as they sell. It&apos;s paid in the same transaction as the sale, straight
              to your wallet.
            </p>
            <p className="tnum rounded-2xl border border-white/10 p-5 text-[16px] text-mist">
              Refer a designer who sells $4,000 a month and you earn{" "}
              <span className="text-foam">$7.50 every month</span>, with nothing to claim.
            </p>
            <div>
              <Button href="/app#refer" variant="ghost">
                Get your referral link
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section id="build" className="mx-auto max-w-6xl px-6 py-24">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.2fr] lg:items-center">
          <div>
            <h2 className="text-[40px] leading-[1.05] font-light tracking-[-0.035em] text-foam sm:text-[52px]">
              Put a pay button on any site.
            </h2>
            <p className="mt-6 max-w-md text-[17px] leading-relaxed text-mist/80">
              One script tag turns any link into a &ldquo;Pay with Rillo&rdquo; button. Payments are contract
              events, so your backend can read them from any Stellar RPC.
            </p>
          </div>
          <CopySnippet
            code={`<script src="https://YOUR-RILLO-SITE/embed.js"\n  data-link="1" async></script>`}
          />
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-6 pb-24">
        <div className="riverlight flex flex-col items-start gap-6 rounded-[32px] border border-white/[0.08] p-10 sm:p-14">
          <h2 className="max-w-xl text-[36px] leading-[1.05] font-light tracking-[-0.035em] text-foam sm:text-[48px]">
            Your first link takes about a minute.
          </h2>
          <Button href="/app" size="lg">
            Create your first link
          </Button>
          <p className="text-[14px] text-stone">
            Rillo runs on {STELLAR.name} today, with test USDC. Contract{" "}
            <span className="font-mono text-[13px]">{RILLO_CONTRACT.slice(0, 6)}…</span>
          </p>
        </div>
      </section>
      <Footer />
    </>
  );
}

function Tick() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" className="mt-0.5 shrink-0" aria-hidden>
      <circle cx="10" cy="10" r="9" fill="none" stroke="#5CD6EA" strokeOpacity=".5" />
      <path d="M6 10.3 8.6 13 14 7.5" fill="none" stroke="#5CD6EA" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/** 100 USDC paid through a referred seller's link, split in one transaction. */
function SplitPicture() {
  return (
    <figure className="rounded-[28px] border border-white/[0.08] bg-deep p-7 sm:p-9">
      <figcaption className="text-[15px] text-stone">One payment of 100 USDC, one transaction</figcaption>
      <div className="mt-8 flex h-14 overflow-hidden rounded-2xl" aria-hidden>
        <div className="water w-[96%]" />
        <div className="w-[2.5%] bg-foam/80" />
        <div className="w-[1.5%] bg-signal" />
      </div>
      <dl className="tnum mt-8 grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-4 text-[16px]">
        <span className="water size-3 rounded-full" />
        <dt>Seller</dt>
        <dd className="text-right text-foam">99.25</dd>
        <span className="size-3 rounded-full bg-foam/80" />
        <dt>Rillo</dt>
        <dd className="text-right text-foam">0.5625</dd>
        <span className="size-3 rounded-full bg-signal" />
        <dt>Referrer</dt>
        <dd className="text-right text-foam">0.1875</dd>
        <span className="size-3 rounded-full ring-1 ring-white/30" />
        <dt className="text-stone">Left in Rillo&apos;s contract</dt>
        <dd className="text-right text-stone">0.00</dd>
      </dl>
      <p className="mt-6 text-[13px] text-stone">Bar widths are exaggerated for the small shares so they stay visible.</p>
    </figure>
  );
}
