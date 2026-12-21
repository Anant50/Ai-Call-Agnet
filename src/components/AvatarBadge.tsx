import React from "react";

interface AvatarBadgeProps {
  initials: string;
  bg?: string;
  fg?: string;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}

const SIZE_MAP = {
  sm: "h-9 w-9 text-xs",
  md: "h-12 w-12 text-sm",
  lg: "h-16 w-16 text-lg",
  xl: "h-24 w-24 text-2xl",
};

export function AvatarBadge({
  initials,
  bg = "#dbeafe",
  fg = "#1d4ed8",
  size = "md",
  className = "",
}: AvatarBadgeProps) {
  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center rounded-full border border-black/15 font-bold tracking-tight select-none ${SIZE_MAP[size]} ${className}`}
      style={{ backgroundColor: bg, color: fg }}
      aria-hidden="true"
    >
      {initials}
    </div>
  );
}
