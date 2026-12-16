import Link from "next/link";
import { Logo } from "./logo";
import { RILLO_CONTRACT, STELLAR } from "@/lib/config";

type BtnProps = {
  children: React.ReactNode;
  href?: string;
  onClick?: () => void;
  variant?: "primary" | "ghost" | "light" | "water";
  size?: "md" | "lg";
  disabled?: boolean;
  type?: "button" | "submit";
  className?: string;
};

const variants = {
  primary: "bg-foam text-riverbed hover:bg-white",
  light: "bg-riverbed text-foam hover:bg-deep",
  ghost: "bg-white/[0.06] text-mist ring-1 ring-white/10 hover:bg-white/[0.1]",
  water: "water text-riverbed hover:brightness-110",
};

export function Button({ children, href, onClick, variant = "primary", size = "md", disabled, type = "button", className = "" }: BtnProps) {
  const cls = `inline-flex items-center justify-center gap-2 rounded-full font-medium transition-[background,filter,transform] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40 ${
    size === "lg" ? "h-13 px-7 text-[16px]" : "h-11 px-5 text-[15px]"
  } ${variants[variant]} ${className}`;
  if (href) {
    return (
      <Link href={href} className={cls}>
        {children}
      </Link>
    );
  }
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={cls}>
      {children}
    </button>
  );
}

export function Nav({ right }: { right?: React.ReactNode }) {
  return (
    <header className="sticky top-3 z-40 px-3 sm:top-4 sm:px-6">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between rounded-full border border-white/10 bg-riverbed/75 pr-2 pl-5 backdrop-blur-xl">
        <Link href="/" aria-label="Rillo home">
          <Logo />
        </Link>
        <div className="hidden items-center gap-7 text-[15px] text-stone md:flex">
          <Link href="/#how" className="hover:text-foam">
            How it works
          </Link>
          <Link href="/#fees" className="hover:text-foam">
            Fees
          </Link>
          <Link href="/#refer" className="hover:text-foam">
            Referrals
          </Link>
          <Link href="/#build" className="hover:text-foam">
            For developers
          </Link>
          <Link href="/@studio-ada" className="hover:text-foam">
            Example shop
          </Link>
        </div>
        {right ?? (
          <Button href="/app" className="h-12">
            Open Rillo
          </Button>
        )}
      </nav>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-auto border-t border-white/[0.07] px-6 py-10 text-[14px] text-stone">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <Logo />
        <p className="max-w-md leading-relaxed">
          Running on {STELLAR.name}. Contract{" "}
          <a
            className="font-mono text-[13px] text-mist underline decoration-white/20 underline-offset-4 hover:decoration-glacier"
            href={`${STELLAR.explorer}/contract/${RILLO_CONTRACT}`}
            target="_blank"
            rel="noreferrer"
          >
            {RILLO_CONTRACT.slice(0, 6)}…{RILLO_CONTRACT.slice(-6)}
          </a>
          . Open source, MIT.
        </p>
      </div>
    </footer>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-[14px] font-medium text-mist">{label}</span>
      {children}
      {hint && <span className="text-[13px] text-stone">{hint}</span>}
    </label>
  );
}

export const inputCls =
  "h-12 w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 text-[15px] text-foam placeholder:text-slate outline-none transition focus:border-glacier/60 focus:bg-white/[0.06]";

export function Notice({ tone = "info", children }: { tone?: "info" | "error" | "ok"; children: React.ReactNode }) {
  const t = {
    info: "border-white/10 bg-white/[0.04] text-mist",
    error: "border-danger/30 bg-danger/[0.08] text-[#ffc9c9]",
    ok: "border-ok/30 bg-ok/[0.08] text-[#c8f5e1]",
  }[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-xl border px-4 py-3 text-[14px] leading-relaxed ${t}`}>
      {children}
    </div>
  );
}

export function TxLink({ hash, label }: { hash: string; label?: string }) {
  return (
    <a
      href={`${STELLAR.explorer}/tx/${hash}`}
      target="_blank"
      rel="noreferrer"
      className="font-mono text-[13px] text-glacier underline decoration-glacier/30 underline-offset-4 hover:decoration-glacier"
    >
      {label ?? `${hash.slice(0, 8)}…${hash.slice(-6)}`}
    </a>
  );
}
