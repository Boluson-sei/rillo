import { useId } from "react";

/** Three rills merging into one point: money from many chains, one place to land. */
export function Mark({ size = 28, className = "" }: { size?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden className={className}>
      <defs>
        <linearGradient id={`rg-${id}`} x1="2" y1="4" x2="30" y2="28" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FF7A2F" />
          <stop offset="1" stopColor="#FFB25C" />
        </linearGradient>
      </defs>
      <g stroke={`url(#rg-${id})`} strokeWidth="3" strokeLinecap="round">
        <path d="M3.5 6.5C12 6.5 13 16 21.5 16" />
        <path d="M3.5 16H21.5" opacity="0.75" />
        <path d="M3.5 25.5C12 25.5 13 16 21.5 16" />
      </g>
      <circle cx="25.5" cy="16" r="4" fill={`url(#rg-${id})`} />
    </svg>
  );
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <Mark />
      <span className="text-[22px] font-medium tracking-[-0.04em] text-chalk">rillo</span>
    </span>
  );
}
