import { Suspense } from "react";
import { Mini } from "@/components/mini";
import { Receipt } from "./receipt";

export const metadata = { title: "Receipt" };

export default function Page({ params }: PageProps<"/r/[hash]">) {
  return (
    <Mini>
      <Suspense fallback={<div className="h-[460px] animate-pulse rounded-[28px] bg-white/[0.04]" />}>
        {params.then(({ hash }) => (
          <Receipt hash={hash} />
        ))}
      </Suspense>
    </Mini>
  );
}
