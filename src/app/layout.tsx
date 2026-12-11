import type { Metadata } from "next";
import { Geist, Fraunces } from "next/font/google";
import "./globals.css";
import Link from "next/link";
import { Header } from "@/components/Header";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "FoodBridge — Surplus food, shared with care",
  description:
    "FoodBridge connects hotels, venues and caterers with surplus food to ashrams, orphanages and NGOs across India.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${geistSans.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <Header />
        <main className="flex-1">{children}</main>
        <footer className="bg-leaf-900 text-white/70">
          <div className="container-page grid gap-10 py-14 md:grid-cols-[1.5fr_1fr_1fr]">
            <div>
              <div className="h-display text-2xl font-semibold text-white">
                Food<span className="text-saffron-400">Bridge</span>
              </div>
              <p className="mt-3 max-w-sm text-sm leading-relaxed">
                Connecting surplus food from hotels, venues and caterers with ashrams, orphanages and NGOs
                across India.
              </p>
            </div>
            <div className="text-sm">
              <div className="mb-3 font-semibold text-white">Get started</div>
              <ul className="space-y-2">
                <li><Link href="/signup?role=donor" className="hover:text-white">Donate food</Link></li>
                <li><Link href="/signup?role=receiver" className="hover:text-white">Request food</Link></li>
                <li><Link href="/login" className="hover:text-white">Log in</Link></li>
              </ul>
            </div>
            <div className="text-sm">
              <div className="mb-3 font-semibold text-white">FoodBridge</div>
              <ul className="space-y-2">
                <li><Link href="/admin" className="hover:text-white">Admin login</Link></li>
                <li><a href="https://unsplash.com" target="_blank" rel="noreferrer" className="hover:text-white">Photos from Unsplash</a></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-white/10 py-5 text-center text-xs">
            © {new Date().getFullYear()} FoodBridge · India · Every meal reaches someone.
          </div>
        </footer>
      </body>
    </html>
  );
}
