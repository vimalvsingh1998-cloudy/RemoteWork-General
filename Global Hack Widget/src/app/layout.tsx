import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Global Hack Widget — AU/UK cyber intelligence",
  description:
    "A workspace for tracking cyber incidents relevant to Australia and the United Kingdom, with verification tiers, regulatory tracking aids and briefing views.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#090B10",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-AU" className="dark">
      <body className="bg-canvas text-ink antialiased">{children}</body>
    </html>
  );
}
