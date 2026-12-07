import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "VogueBlanc — A considered way to show up",
  description:
    "Discover fashion events, curate your wardrobe, and compose a look that feels entirely your own.",
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
