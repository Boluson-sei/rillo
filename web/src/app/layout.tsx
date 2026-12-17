import type { Metadata } from "next";
import { IBM_Plex_Mono, Onest } from "next/font/google";
import { WalletProvider } from "@/lib/wallet";
import "./globals.css";

const onest = Onest({ variable: "--font-onest", subsets: ["latin"], weight: ["300", "400", "500", "600"] });
const plexMono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  title: { default: "Rillo · Get paid from any chain", template: "%s · Rillo" },
  description:
    "Payment links and a small shop that take USDC from Stellar, Ethereum, Base, Arbitrum or Polygon and pay you on Stellar in about a minute. 0.75% per sale. Rillo never holds your money.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${onest.variable} ${plexMono.variable} h-full`}>
      <body className="flex min-h-full flex-col">
        <WalletProvider>{children}</WalletProvider>
      </body>
    </html>
  );
}
