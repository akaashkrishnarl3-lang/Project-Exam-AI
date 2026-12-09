"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { ThemePreference, useTheme } from "./ThemeProvider";

interface ThemeToggleProps {
  compact?: boolean;
}

const MODES: { id: ThemePreference; label: string; icon: typeof Sun }[] = [
  { id: "light", label: "Light", icon: Sun },
  { id: "dark", label: "Dark", icon: Moon },
  { id: "system", label: "System", icon: Monitor },
];

export default function ThemeToggle({ compact = false }: ThemeToggleProps) {
  const { theme, resolvedTheme, mounted, setTheme } = useTheme();

  if (compact) {
    const nextMap: Record<ThemePreference, ThemePreference> = {
      light: "dark",
      dark: "system",
      system: "light",
    };

    const CurrentIcon = !mounted
      ? Monitor
      : theme === "system"
      ? Monitor
      : resolvedTheme === "dark"
      ? Moon
      : Sun;

    const label = !mounted
      ? "Theme selector"
      : theme === "system"
      ? `Theme: System (${resolvedTheme})`
      : `Theme: ${theme === "dark" ? "Dark" : "Light"}`;

    return (
      <button
        type="button"
        onClick={() => setTheme(nextMap[theme])}
        aria-label={mounted ? `${label}. Click to switch theme` : "Switch color theme"}
        title={mounted ? `${label} (click to switch)` : "Switch color theme"}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-surface-secondary text-ink-muted hover:text-ink border border-line transition-colors cursor-pointer focus-ring"
      >
        <CurrentIcon className="w-3.5 h-3.5" aria-hidden="true" />
        <span className="hidden sm:inline capitalize">{mounted ? theme : "Theme"}</span>
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label="Theme preference"
      className="inline-flex items-center p-0.5 rounded-lg bg-surface-secondary border border-line"
    >
      {MODES.map((m) => {
        const Icon = m.icon;
        const active = mounted && theme === m.id;
        return (
          <button
            key={m.id}
            type="button"
            onClick={() => setTheme(m.id)}
            aria-label={`${m.label} theme`}
            aria-pressed={active}
            title={`${m.label} theme`}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer focus-ring ${
              active
                ? "bg-surface text-ink shadow-xs border border-line"
                : "text-ink-muted hover:text-ink border border-transparent"
            }`}
          >
            <Icon className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden md:inline">{m.label}</span>
          </button>
        );
      })}
    </div>
  );
}
