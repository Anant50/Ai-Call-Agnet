"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import type { ChannelType, Scenario, UserAccount } from "@/lib/types";

interface VoiceDrawerState {
  open: boolean;
  scenario: Scenario | null;
  channel: ChannelType;
}

interface AppContextValue {
  user: UserAccount | null;
  loadingUser: boolean;
  theme: "light" | "dark";
  toggleTheme: () => void;
  language: string;
  setLanguage: (lang: string) => void;
  signInOpen: boolean;
  setSignInOpen: (open: boolean) => void;
  helpOpen: boolean;
  setHelpOpen: (open: boolean) => void;
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
  voiceDrawer: VoiceDrawerState;
  startLiveSession: (scenario: Scenario, channel?: ChannelType) => void;
  closeLiveSession: () => void;
  refreshUser: () => Promise<void>;
  signIn: (email: string, provider?: string) => Promise<void>;
  signOut: () => Promise<void>;
  toast: string | null;
  showToast: (message: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function subscribeTheme(cb: () => void) {
  window.addEventListener("voxdeskk-theme", cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener("voxdeskk-theme", cb);
    window.removeEventListener("storage", cb);
  };
}

function getThemeSnapshot(): "light" | "dark" {
  try {
    return localStorage.getItem("voxdeskk_theme") === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

function getThemeServerSnapshot(): "light" | "dark" {
  return "light";
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserAccount | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getThemeServerSnapshot
  );
  const [language, setLanguage] = useState("EN-US");
  const [signInOpen, setSignInOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [voiceDrawer, setVoiceDrawer] = useState<VoiceDrawerState>({
    open: false,
    scenario: null,
    channel: "Web",
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
      root.classList.remove("light");
      root.style.colorScheme = "dark";
    } else {
      root.classList.remove("dark");
      root.classList.add("light");
      root.style.colorScheme = "light";
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    const next = getThemeSnapshot() === "dark" ? "light" : "dark";
    try {
      localStorage.setItem("voxdeskk_theme", next);
    } catch {
      // ignore
    }
    window.dispatchEvent(new Event("voxdeskk-theme"));
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3000);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { user: UserAccount | null };
        setUser(data.user);
      }
    } finally {
      setLoadingUser(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const signIn = useCallback(
    async (email: string, provider = "email") => {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, provider }),
      });
      if (res.ok) {
        const data = (await res.json()) as { user: UserAccount };
        setUser(data.user);
        setSignInOpen(false);
        showToast(`Signed in as ${data.user.email}`);
      }
    },
    [showToast]
  );

  const signOut = useCallback(async () => {
    await fetch("/api/auth", { method: "DELETE" });
    setUser(null);
    showToast("Signed out");
  }, [showToast]);

  const startLiveSession = useCallback(
    (scenario: Scenario, channel: ChannelType = "Web") => {
      setVoiceDrawer({ open: true, scenario, channel });
    },
    []
  );

  const closeLiveSession = useCallback(() => {
    setVoiceDrawer((prev) => ({ ...prev, open: false }));
  }, []);

  return (
    <AppContext.Provider
      value={{
        user,
        loadingUser,
        theme,
        toggleTheme,
        language,
        setLanguage,
        signInOpen,
        setSignInOpen,
        helpOpen,
        setHelpOpen,
        commandOpen,
        setCommandOpen,
        voiceDrawer,
        startLiveSession,
        closeLiveSession,
        refreshUser,
        signIn,
        signOut,
        toast,
        showToast,
      }}
    >
      {children}
      {toast && (
        <div
          role="status"
          className="fixed right-5 bottom-5 z-50 rounded-lg border border-zinc-200 bg-zinc-900 px-4 py-2.5 text-xs text-white shadow-lg dark:border-zinc-700 dark:bg-zinc-100 dark:text-zinc-900"
        >
          {toast}
        </div>
      )}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp must be used inside AppProvider");
  }
  return ctx;
}
