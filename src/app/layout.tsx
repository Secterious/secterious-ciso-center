import type { Metadata } from "next";
import { Assistant, Heebo, JetBrains_Mono } from "next/font/google";
import { getPrefs } from "@/i18n";
import "./globals.css";

const heebo = Heebo({ variable: "--font-heebo", subsets: ["hebrew", "latin"], display: "swap" });
const assistant = Assistant({ variable: "--font-assistant", subsets: ["hebrew", "latin"], display: "swap" });
const mono = JetBrains_Mono({ variable: "--font-mono-face", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "SECTERIOUS | CISO COMMAND CENTER", template: "%s · CISO COMMAND CENTER" },
  description: "מרכז השליטה והניהול של פעילות אבטחת המידע",
  robots: { index: false, follow: false },
  icons: { icon: "/brand/helmet.png" },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { lang, dir, theme } = await getPrefs();
  return (
    <html lang={lang} dir={dir} data-theme={theme} className={`${heebo.variable} ${assistant.variable} ${mono.variable} h-full`} suppressHydrationWarning>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
