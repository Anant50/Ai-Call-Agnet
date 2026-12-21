"use client";

import React from "react";
import { Copy, Handshake, TrendingUp, Users } from "lucide-react";
import { useApp } from "@/components/AppContext";

export default function AffiliatePage() {
  const { user, setSignInOpen, showToast } = useApp();
  const code = user?.affiliateCode ?? "VOX-PARTNER-25";
  const shareUrl = `http://localhost:3000/?ref=${code}`;

  return (
    <div className="dot-grid-bg min-h-full px-4 py-8 pb-20 md:px-10">
      <div className="mx-auto max-w-4xl">
        <div className="flex items-center gap-2.5">
          <Handshake className="h-6 w-6 text-[#0070f3]" />
          <h1 className="text-2xl font-bold text-zinc-950">
            Voxdeskk Affiliate Program
          </h1>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-zinc-600">
          Earn 25% recurring commission for 12 months when teams build and deploy live AI teammates through your referral link.
        </p>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-zinc-200 bg-white p-5">
            <div className="flex items-center gap-2 text-xs text-zinc-500">
              <Users className="h-4 w-4 text-[#0070f3]" /> Active Referrals
            </div>
            <div className="mt-2 text-2xl font-bold text-zinc-950">
              {user?.referralsCount ?? 0}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-5">
            <div className="flex items-center gap-2 text-xs text-zinc-500">
              <TrendingUp className="h-4 w-4 text-emerald-600" /> Estimated Earnings
            </div>
            <div className="mt-2 text-2xl font-bold text-emerald-600">
              ${user?.earningsUsd ?? 0}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-5">
            <div className="text-xs text-zinc-500">Partner Tier</div>
            <div className="mt-2 text-2xl font-bold text-[#0070f3]">25% RevShare</div>
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-6">
          <h2 className="text-sm font-bold text-zinc-950">Your Referral Link</h2>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input
              readOnly
              value={shareUrl}
              className="flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-800 outline-none"
            />
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(shareUrl);
                showToast("Referral link copied");
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0070f3] px-4 py-2 text-xs font-semibold text-white hover:bg-[#005cc5]"
            >
              <Copy className="h-3.5 w-3.5" /> Copy Link
            </button>
          </div>
          {!user && (
            <p className="mt-3 text-[11px] text-zinc-500">
              <button
                type="button"
                onClick={() => setSignInOpen(true)}
                className="font-semibold text-[#0070f3] underline"
              >
                Sign in
              </button>{" "}
              to bind payouts to your workspace account.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
