"use client";

import React from "react";
import { X } from "lucide-react";
import { useApp } from "./AppContext";
import { LiveConversationPlayer } from "./LiveConversationPlayer";

export function LiveVoiceDrawer() {
  const { voiceDrawer, closeLiveSession } = useApp();
  const { open, scenario, channel } = voiceDrawer;

  if (!open || !scenario) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-xs md:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Live session: ${scenario.title}`}
        className="h-[90vh] w-full max-w-5xl overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl"
      >
        <LiveConversationPlayer
          key={`${scenario.id}-${channel}`}
          scenario={scenario}
          channel={channel}
          headerExtra={
            <button
              type="button"
              onClick={closeLiveSession}
              aria-label="Close session"
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
            >
              <X className="h-4 w-4" />
            </button>
          }
        />
      </div>
    </div>
  );
}
