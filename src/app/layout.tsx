import type { Metadata } from "next";
import { Suspense } from "react";
import { Inter, Playfair_Display, Space_Mono } from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/components/AppContext";
import { AppShell } from "@/components/AppShell";

const spaceMono = Space_Mono({
  variable: "--font-space-mono",
  subsets: ["latin"],
  weight: ["400", "700"],
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  style: ["italic", "normal"],
  weight: ["500", "600", "700"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Voxdeskk - Build Production-Ready Voice AI Teammates",
  description:
    "Build, test, and deploy live voice AI teammates across web, phone calls, online meetings, and MCP.",
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('voxdeskk_theme');if(t==='dark'){var r=document.documentElement;r.classList.add('dark');r.classList.remove('light');r.style.colorScheme='dark';}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${spaceMono.variable} ${playfair.variable} ${inter.variable} light`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen antialiased">
        <AppProvider>
          <Suspense
            fallback={<div className="min-h-screen bg-white dark:bg-[#09090b]" />}
          >
            <AppShell>{children}</AppShell>
          </Suspense>
        </AppProvider>
      </body>
    </html>
  );
}
