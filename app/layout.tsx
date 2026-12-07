import type { Metadata } from "next";
import { SiteMotion } from "@/components/site/site-motion";
import "./globals.css";
import "./motion.css";
import "./mobile-refinements.css";

export const metadata: Metadata = {
  title: "Analog Future | Design & Product Studio",
  description:
    "Analog Future is an independent studio creating brand systems, digital products, and visual communication.",
  icons: {
    icon: "/favicon.svg?v=2",
    shortcut: "/favicon.svg?v=2",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preload" href="/fonts/Karla-Variable.ttf" as="font" type="font/ttf" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/InstrumentSans-Variable.ttf" as="font" type="font/ttf" crossOrigin="anonymous" />
      </head>
      <body>{children}<SiteMotion /></body>
    </html>
  );
}
