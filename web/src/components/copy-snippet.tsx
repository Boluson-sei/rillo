"use client";

import { useState } from "react";
import { useOrigin } from "@/lib/client";

export function CopySnippet({ code, label = "Embed code" }: { code: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const origin = useOrigin();
  const text = code.replace("https://YOUR-RILLO-SITE", origin);
  return (
    <div className="overflow-hidden rounded-[24px] border border-white/10 bg-[#0d0c0b]">
      <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-3">
        <span className="text-[13px] text-stone">{label}</span>
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="rounded-full px-3 py-1 text-[13px] text-sand hover:bg-white/10"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto p-5 font-mono text-[13.5px] leading-relaxed text-sand">
        <code>{text}</code>
      </pre>
    </div>
  );
}
