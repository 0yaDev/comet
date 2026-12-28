import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Comet — Stellar Bounty Terminal",
  description: "Find the highest-EV Stellar hackathon. Paste your CLAUDE.md. Get an AI credit and build-time estimate.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-bg text-ink font-sans">{children}</body>
    </html>
  );
}
