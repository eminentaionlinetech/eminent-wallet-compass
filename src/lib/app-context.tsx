import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

import type { AppMode } from "./nav";

type AppContextValue = {
  /** Every session starts in test mode; live mode must be chosen explicitly. */
  mode: AppMode;
  setMode: (mode: AppMode) => void;
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<AppMode>("test");
  const value = useMemo(() => ({ mode, setMode }), [mode]);
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
