import { useQuery } from "@tanstack/react-query";
import { Link, useRouterState } from "@tanstack/react-router";
import { Lock, LogOut } from "lucide-react";
import type { ReactNode } from "react";

import { useApp } from "@/lib/app-context";
import { useAuth } from "@/lib/auth";
import { getNavItems, isNavActive } from "@/lib/nav";
import { rolesQueryOptions } from "@/lib/profile";
import { cn } from "@/lib/utils";

import { Logo } from "./Logo";
import { ModeBanner } from "./ModeBanner";

/** Pages that show only the mode banner, without wallet navigation. */
const BARE_PATHS = ["/auth", "/register", "/setup"];

export function AppShell({ children }: { children: ReactNode }) {
  const { mode } = useApp();
  const { user, signOut } = useAuth();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { data: roles } = useQuery({ ...rolesQueryOptions(user?.id ?? ""), enabled: !!user });
  const isAdmin = roles?.includes("admin") ?? false;
  const items = getNavItems(isAdmin ? "admin" : "user");

  if (BARE_PATHS.includes(pathname)) {
    return (
      <div className="min-h-dvh bg-background">
        <ModeBanner />
        <div key={pathname} className="animate-page-in">
          {children}
        </div>
      </div>
    );
  }

  const initial = (user?.email ?? "?")[0]?.toUpperCase();

  return (
    <div className="min-h-dvh bg-background">
      <ModeBanner />

      <div className="flex w-full">
        {/* Desktop sidebar */}
        <aside className="sticky top-11 hidden h-[calc(100dvh-2.75rem)] w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground md:flex">
          <div className="px-5 pt-6 pb-8">
            <Link to="/" aria-label="Eminent Wallet home">
              <Logo inverse />
            </Link>
          </div>

          <nav aria-label="Main" className="flex-1 space-y-1 px-3">
            <p className="px-3 pb-2 font-mono text-[10px] tracking-[0.22em] text-sidebar-foreground/45 uppercase">
              Menu
            </p>
            {items.map((item) => {
              const active = isNavActive(item.to, pathname);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-200",
                    active
                      ? "bg-sidebar-accent text-sidebar-accent-foreground"
                      : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                  )}
                >
                  <span
                    className={cn(
                      "absolute top-1/2 left-0 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-sidebar-primary transition-opacity duration-200",
                      active ? "opacity-100" : "opacity-0",
                    )}
                  />
                  <item.icon
                    className={cn("size-[18px]", active && "text-sidebar-primary")}
                    strokeWidth={active ? 2.2 : 1.8}
                  />
                  {item.label}
                  {item.adminOnly && (
                    <span className="ml-auto rounded bg-sidebar-primary/15 px-1.5 py-0.5 font-mono text-[9px] tracking-wider text-sidebar-primary uppercase">
                      Staff
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="m-3 rounded-xl border border-sidebar-border bg-sidebar-accent/50 p-3.5">
            <div className="flex items-center gap-2 text-xs font-medium text-sidebar-accent-foreground">
              <Lock className="size-3.5 text-sidebar-primary" />
              Secured session
            </div>
            <p className="mt-1 truncate text-[11px] text-sidebar-foreground/60">{user?.email}</p>
            <p className="text-[11px] text-sidebar-foreground/60">
              {mode === "live" ? "Live mode · real funds" : "Test mode · simulated funds"}
            </p>
            <button
              type="button"
              onClick={signOut}
              className="mt-3 flex items-center gap-1.5 text-[11px] font-semibold text-sidebar-foreground/80 transition-colors hover:text-sidebar-accent-foreground"
            >
              <LogOut className="size-3.5" />
              Sign out
            </button>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile top bar */}
          <header className="sticky top-11 z-40 flex h-14 items-center justify-between border-b bg-background/85 px-4 backdrop-blur-md md:hidden">
            <Link to="/" aria-label="Eminent Wallet home">
              <Logo />
            </Link>
            <Link
              to="/profile"
              aria-label="Your profile"
              className="flex size-9 items-center justify-center rounded-full bg-primary font-display text-sm font-semibold text-primary-foreground"
            >
              {initial}
            </Link>
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-28 md:px-8 md:pt-10 md:pb-12">
            <div key={pathname} className="animate-page-in">
              {children}
            </div>
          </main>
        </div>
      </div>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:hidden"
      >
        <div className="grid" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
          {items.map((item) => {
            const active = isNavActive(item.to, pathname);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex flex-col items-center gap-1 py-2.5 text-[10.5px] font-semibold transition-colors duration-200",
                  active ? "text-foreground" : "text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "absolute top-0 h-[3px] w-8 rounded-b-full bg-success transition-all duration-300",
                    active ? "opacity-100" : "w-0 opacity-0",
                  )}
                />
                <span
                  className={cn(
                    "flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-200",
                    active && "bg-success-soft",
                  )}
                >
                  <item.icon className={cn("size-[19px]", active && "text-success")} strokeWidth={active ? 2.2 : 1.8} />
                </span>
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
