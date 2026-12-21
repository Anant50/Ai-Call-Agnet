"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  BookOpen,
  Cpu,
  FileText,
  Globe,
  Handshake,
  Headphones,
  HelpCircle,
  Home,
  Library,
  ListChecks,
  LogIn,
  LogOut,
  Menu,
  Moon,
  PhoneCall,
  Settings,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { useApp } from "./AppContext";
import { CommandPaletteModal } from "./CommandPaletteModal";
import { LiveVoiceDrawer } from "./LiveVoiceDrawer";
import { SignInModal } from "./SignInModal";

const LANGUAGES = ["EN-US", "EN-GB", "ES-ES", "FR-FR", "DE-DE", "HI-IN"];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    user,
    toggleTheme,
    language,
    setLanguage,
    setSignInOpen,
    signOut,
    helpOpen,
    setHelpOpen,
    setCommandOpen,
  } = useApp();

  const [sidebarWidth, setSidebarWidth] = useState(256);
  const [mobileOpen, setMobileOpen] = useState(false);

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = sidebarWidth;
    const onMove = (moveEvt: MouseEvent) => {
      const next = Math.max(210, Math.min(340, startWidth + (moveEvt.clientX - startX)));
      setSidebarWidth(next);
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const navPrimary = [
    { href: "/channels", label: "Calling", icon: PhoneCall },
    { href: "/batch-calls", label: "Batch Calls", icon: ListChecks },
    { href: "/analytics", label: "Analytics", icon: BarChart3 },
    { href: "/sessions", label: "Sessions", icon: Activity },
    { href: "/library", label: "Library", icon: Library },
    { href: "/studio", label: "Studio", icon: Sparkles },
    { href: "/workspace", label: "Workspace", icon: Sparkles },
    { href: "/copilot", label: "Copilot", icon: Headphones },
  ];

  const navResources = [
    { href: "/mcp", label: "MCP", icon: Cpu, badge: "NEW" },
    { href: "/docs", label: "Documentation", icon: BookOpen },
    { href: "/affiliate", label: "Affiliate Program", icon: Handshake },
    { href: "/settings", label: "Settings & Billing", icon: Settings },
  ];

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  const breadcrumbLabel = (() => {
    if (pathname === "/") return null;
    const seg = pathname.split("/").filter(Boolean)[0] ?? "";
    const map: Record<string, string> = {
      library: "Library",
      collections: "Courses",
      copilot: "Copilot",
      studio: "Agent Studio",
      "advanced-scenario-create": "Agent Studio",
      sessions: "Sessions",
      analytics: "Analytics",
      "batch-calls": "Batch Calling",
      channels: "Calling & Channels",
      workspace: "Workspace",
      embed: "Website Embed",
      mcp: "MCP",
      docs: "Documentation",
      affiliate: "Affiliate Program",
      settings: "Settings",
      terms: "Terms",
      "privacy-policy": "Privacy Policy",
    };
    return map[seg] ?? seg;
  })();

  const SidebarContent = (
    <div className="flex h-full flex-col bg-white dark:bg-[#111215]">
      {/* Brand */}
      <div className="flex h-14 items-center justify-between border-b border-transparent px-4">
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 text-zinc-900 dark:text-zinc-100"
        >
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border-2 border-zinc-900 text-[11px] font-bold dark:border-zinc-100">
            V
          </span>
          <span className="text-sm font-bold tracking-wider uppercase">
            VOXDESKK
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded p-1 text-zinc-500 md:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-2">
        <nav className="space-y-0.5" aria-label="Primary">
          {navPrimary.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs transition ${
                  active
                    ? "bg-zinc-100 font-semibold text-[#0070f3] dark:bg-[#1e3a5f]/45 dark:text-blue-400"
                    : "text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800/70"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-6 px-2.5 pb-1.5 text-[10px] font-bold tracking-wider text-zinc-400 uppercase">
          RESOURCES
        </div>
        <nav className="space-y-0.5" aria-label="Resources">
          {navResources.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-xs transition ${
                  active
                    ? "bg-zinc-100 font-semibold text-[#0070f3] dark:bg-[#1e3a5f]/45 dark:text-blue-400"
                    : "text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800/70"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badge && (
                  <span className="rounded-full bg-gradient-to-r from-[#0070f3] to-purple-500 px-1.5 py-0.5 text-[9px] font-bold text-white">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Bottom Account / CTA */}
      <div className="space-y-2.5 p-3">
        {user ? (
          <div className="rounded-xl border border-blue-200/70 bg-blue-50/40 p-3 dark:border-blue-900/60 dark:bg-blue-950/30">
            <div className="flex items-center justify-between">
              <span className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                {user.name}
              </span>
              <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-[#0070f3] dark:bg-blue-900/60 dark:text-blue-300">
                Unlimited
              </span>
            </div>
            <div className="mt-1 text-[11px] text-zinc-600 dark:text-zinc-400">
              <span className="font-bold text-[#0070f3] dark:text-blue-400">
                No time limit
              </span>{" "}
              across all features
            </div>
            <button
              type="button"
              onClick={() => void signOut()}
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white py-1.5 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign out
            </button>
          </div>
        ) : (
          <>
            <div className="rounded-xl border border-blue-200/80 bg-blue-50/50 p-3 text-xs leading-relaxed text-zinc-700 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-zinc-300">
              <span className="font-bold text-[#0070f3] dark:text-blue-400">
                Unlimited Access
              </span>{" "}
              — No time limit on calls, agents, or batching
            </div>
            <button
              type="button"
              onClick={() => setSignInOpen(true)}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0070f3] py-2.5 text-xs font-semibold text-white transition hover:bg-[#005cc5]"
            >
              <LogIn className="h-3.5 w-3.5" /> Sign in
            </button>
          </>
        )}
      </div>
    </div>
  );

  if (pathname?.startsWith("/embed/minimal")) {
    return <>{children}</>;
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-white text-zinc-900 dark:bg-[#0a0b0d] dark:text-zinc-100">
      {/* Desktop Sidebar */}
      <aside
        style={{ width: `${sidebarWidth}px` }}
        className="relative hidden shrink-0 border-r border-zinc-200 dark:border-zinc-800 md:block"
      >
        {SidebarContent}
        <div
          role="separator"
          aria-label="Resize sidebar"
          onMouseDown={startResize}
          className="absolute top-0 right-0 h-full w-1 cursor-col-resize hover:bg-[#0070f3]/40"
        />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 flex bg-black/50 md:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <div
            className="h-full w-64 bg-white shadow-xl dark:bg-[#111215]"
            onClick={(e) => e.stopPropagation()}
          >
            {SidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-zinc-200 bg-white px-4 dark:border-zinc-800 dark:bg-[#111215] md:px-6">
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="rounded-md p-1.5 text-zinc-600 hover:bg-zinc-100 md:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <nav aria-label="Main" className="flex items-center gap-2">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-zinc-700 hover:text-zinc-950 dark:text-zinc-300"
              >
                <Home className="h-3.5 w-3.5" />
                <span>Home</span>
              </Link>
              {breadcrumbLabel && (
                <>
                  <span className="text-zinc-400">&gt;</span>
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {breadcrumbLabel}
                  </span>
                </>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2 md:gap-3">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="hidden items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] text-zinc-500 hover:border-zinc-300 sm:inline-flex dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400"
            >
              <span>Search</span>
              <kbd className="rounded border border-zinc-200 bg-white px-1 text-[10px] dark:border-zinc-700 dark:bg-zinc-800">
                Ctrl K
              </kbd>
            </button>

            {/* Dark / Light Mode Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              title="Toggle light or dark mode"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-xs text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Sun className="hidden h-3.5 w-3.5 text-amber-400 dark:block" />
              <Moon className="block h-3.5 w-3.5 text-zinc-600 dark:hidden" />
              <span className="hidden lg:inline">
                <span className="hidden dark:inline">Light</span>
                <span className="inline dark:hidden">Dark</span>
              </span>
            </button>

            <div className="relative flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300">
              <Globe className="h-3.5 w-3.5 text-zinc-500" />
              <select
                aria-label="Select language"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="cursor-pointer bg-transparent text-xs outline-none"
              >
                {LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Help</span>
            </button>

            {user ? (
              <Link
                href="/settings"
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
              >
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span className="max-w-[120px] truncate">{user.email}</span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setSignInOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0070f3] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#005cc5]"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Sign in</span>
              </button>
            )}
          </div>
        </header>

        {/* Scrollable Page Body */}
        <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
      </div>

      {/* Modals & Drawers */}
      <SignInModal />
      <CommandPaletteModal />
      <LiveVoiceDrawer />

      {helpOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setHelpOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-[#141517]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                Voxdeskk Quick Help
              </h2>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="rounded p-1 text-zinc-400 hover:bg-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ul className="mt-4 space-y-2.5 text-xs text-zinc-600 dark:text-zinc-300">
              <li>• Toggle Light / Dark mode anytime in the top header.</li>
              <li>• Open <strong>Calling</strong> or <strong>Batch Calls</strong> to dial single or CSV-batched AI voice calls.</li>
              <li>• Open <strong>Analytics</strong> for call volume, rubric scores, and member usage trends.</li>
              <li>• Press <kbd className="rounded border px-1">Ctrl K</kbd> anywhere to search scenarios and pages.</li>
            </ul>
            <div className="mt-5 flex justify-end gap-2">
              <Link
                href="/docs"
                onClick={() => setHelpOpen(false)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-50"
              >
                <FileText className="h-3.5 w-3.5" /> Read Docs
              </Link>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="rounded-lg bg-[#0070f3] px-3.5 py-1.5 text-xs font-semibold text-white"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
