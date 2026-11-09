import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { parseRole, type AppMode, type Role } from "./nav";

type AppContextValue = {
  /** Every session starts in test mode; live mode must be chosen explicitly. */
  mode: AppMode;
  setMode: (mode: AppMode) => void;
  /** Preview-only access level until real sign-in exists. */
  role: Role;
  setRole: (role: Role) => void;
};

const AppContext = createContext<AppContextValue | null>(null);
const ROLE_KEY = "eminent-wallet:preview-role";

export function AppProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<AppMode>("test");
  const [role, setRoleState] = useState<Role>("user");

  useEffect(() => {
    setRoleState(parseRole(window.localStorage.getItem(ROLE_KEY)));
  }, []);

  const setRole = useCallback((next: Role) => {
    setRoleState(next);
    window.localStorage.setItem(ROLE_KEY, next);
  }, []);

  const value = useMemo(() => ({ mode, setMode, role, setRole }), [mode, role, setRole]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
