import Link from "next/link";
import { Logo } from "./logo";
import { STELLAR } from "@/lib/config";

/** The quiet frame around checkout, receipt and shop pages: the seller is the star here. */
export function Mini({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="riverlight flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-6">
        <Link href="/" aria-label="Rillo home">
          <Logo />
        </Link>
        <span className="rounded-full border border-white/10 px-3 py-1 text-[13px] text-stone">{STELLAR.name}</span>
      </header>
      <main className={`mx-auto w-full flex-1 px-5 pb-16 ${wide ? "max-w-5xl" : "max-w-[480px]"}`}>{children}</main>
      <footer className="pb-8 text-center text-[13px] text-stone">
        Payments go straight to the seller. <Link href="/" className="text-mist underline decoration-white/20 underline-offset-4">Make your own link with Rillo</Link>
      </footer>
    </div>
  );
}
