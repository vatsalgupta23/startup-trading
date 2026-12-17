import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import { currentUser } from "@/lib/session";
import { signOut } from "./actions";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "StartupTrading — own a piece of early startups",
  description: "Invest small amounts in vetted early-stage startups under Regulation Crowdfunding.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await currentUser();
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased min-h-screen flex flex-col`}>
        <header className="border-b border-line">
          <nav className="mx-auto max-w-6xl px-4 h-14 flex items-center gap-5 text-sm">
            <Link href="/" className="font-semibold text-base tracking-tight">
              Startup<span className="text-accent">Trading</span>
            </Link>
            <Link href="/startups" className="hover:text-accent">Browse raises</Link>
            <Link href="/raise" className="hover:text-accent">Raise money</Link>
            <Link href="/market" className="hover:text-accent">Resale market</Link>
            {user && user.role === "INVESTOR" && (
              <Link href="/portfolio" className="hover:text-accent">Portfolio</Link>
            )}
            {user?.role === "ADMIN" && <Link href="/admin" className="hover:text-accent">Review queue</Link>}
            <div className="ml-auto flex items-center gap-3">
              {user ? (
                <>
                  <span className="text-muted hidden sm:inline">{user.name}</span>
                  <form action={signOut}>
                    <button className="btn-ghost">Sign out</button>
                  </form>
                </>
              ) : (
                <Link href="/login" className="btn">Sign in</Link>
              )}
            </div>
          </nav>
        </header>
        <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-8">{children}</main>
        <footer className="border-t border-line text-xs text-muted">
          <div className="mx-auto max-w-6xl px-4 py-6 space-y-1">
            <p>
              Prototype only. No securities are offered or sold through this site. Before launch, offerings must run
              through a registered funding portal or broker-dealer, and resales through a registered ATS.
            </p>
            <p>Investing in startups is risky. You can lose your entire investment, and shares are hard to sell.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
