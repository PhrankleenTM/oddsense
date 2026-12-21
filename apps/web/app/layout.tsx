export const dynamic = "force-dynamic";

import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { ServiceWorker } from "@/components/service-worker";
import { display, sans, mono } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  title: "Oddsense - Cut the nonsense",
  description:
    "Paste a booking code, see the real chance of every game, and trim the slip to the odds you want.",
  manifest: "/site.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
    other: [{ rel: "mask-icon", url: "/safari-pinned-tab.svg", color: "#3F5FFF" }],
  },
  openGraph: {
    type: "website",
    siteName: "Oddsense",
    title: "Oddsense - Cut the nonsense",
    description: "Paste a booking code, see the real chance of every game, and trim the slip to the odds you want.",
    images: ["/og-default.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Oddsense - Cut the nonsense",
    description: "Paste a booking code, see the real chance of every game, and trim to your odds.",
    images: ["/twitter-card.png"],
  },
  other: {
    "msapplication-TileColor": "#070B14",
    "msapplication-config": "/browserconfig.xml",
  },
};

export const viewport: Viewport = {
  themeColor: "#070B14",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const theme = (await cookies()).get("theme")?.value;
  const isLight = theme === "light";

  return (
    <html lang="en" className={isLight ? "" : "dark"} suppressHydrationWarning>
      <body className={`${display.variable} ${sans.variable} ${mono.variable} font-sans`}>
        <ServiceWorker />
        {children}
      </body>
    </html>
  );
}
