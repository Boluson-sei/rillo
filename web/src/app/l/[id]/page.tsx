import { Suspense } from "react";
import { PayView } from "./pay-view";
import { Mini } from "@/components/mini";

export const metadata = { title: "Pay" };

export default function Page({ params }: PageProps<"/l/[id]">) {
  return (
    <Mini>
      <Suspense fallback={<div className="h-[520px] animate-pulse rounded-[28px] bg-white/[0.04]" />}>
        {params.then(({ id }) => (
          <PayView id={Number(id)} />
        ))}
      </Suspense>
    </Mini>
  );
}
