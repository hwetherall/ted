import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./planner.css";

export const metadata: Metadata = {
  title: {
    default: "Ted’s Bucks",
    template: "%s | Ted’s Bucks",
  },
  description: "Private trip headquarters.",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#101A16",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-AU">
      <body>{children}</body>
    </html>
  );
}
