"use client";

import React from "react";
import { useSearchParams } from "next/navigation";
import { MinimalEmbedPreview } from "./MinimalEmbedPreview";
import type { Scenario } from "@/lib/types";

interface EmbedWidgetProps {
  scenario: Scenario;
  showChrome?: boolean;
  fullViewport?: boolean;
}

export function EmbedWidget({
  scenario,
  showChrome = true,
  fullViewport = false,
}: EmbedWidgetProps) {
  const params = useSearchParams();
  const pulse = params.get("pulse") !== "false";
  const transcribe = params.get("transcribe") !== "false";
  const hidePoweredBy = params.get("hidePoweredBy") === "true";
  const supportsMic = params.get("mic") !== "false";
  const autostart = params.get("autostart") === "true";
  const buttonStartLabel = params.get("buttonStartLabel") || "Start";
  const buttonStopLabel = params.get("buttonStopLabel") || "End";

  if (fullViewport) {
    return (
      <div className="min-h-screen w-full bg-[#07090c]">
        <MinimalEmbedPreview
          scenario={scenario}
          showHeader={false}
          showChrome={false}
          pulse={pulse}
          transcribe={transcribe}
          hidePoweredBy={hidePoweredBy}
          supportsMic={supportsMic}
          autostart={autostart}
          buttonStartLabel={buttonStartLabel}
          buttonStopLabel={buttonStopLabel}
          heightClass="min-h-[calc(100vh-66px)]"
        />
      </div>
    );
  }

  return (
    <div className="dot-grid-bg flex min-h-full items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md">
        <MinimalEmbedPreview
          scenario={scenario}
          showHeader={false}
          showChrome={showChrome}
          pulse={pulse}
          transcribe={transcribe}
          hidePoweredBy={hidePoweredBy}
          supportsMic={supportsMic}
          autostart={autostart}
          buttonStartLabel={buttonStartLabel}
          buttonStopLabel={buttonStopLabel}
        />
      </div>
    </div>
  );
}
