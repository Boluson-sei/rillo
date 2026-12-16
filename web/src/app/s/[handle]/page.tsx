import { Suspense } from "react";
import { Mini } from "@/components/mini";
import { Shop } from "./shop";

export const metadata = { title: "Shop" };

export default function Page({ params }: PageProps<"/s/[handle]">) {
  return (
    <Mini wide>
      <Suspense fallback={<div className="h-[420px] animate-pulse rounded-[28px] bg-white/[0.04]" />}>
        {params.then(({ handle }) => (
          <Shop handle={decodeURIComponent(handle).replace(/^@/, "").toLowerCase()} />
        ))}
      </Suspense>
    </Mini>
  );
}
