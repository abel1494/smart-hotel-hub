"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/components/auth-provider";
import { initials } from "@/lib/format";
import { NAV_ITEMS, ROLE_LABELS, canAccess, homeForRole } from "@/lib/roles";

export function ConsoleShell({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (!canAccess(user.role, pathname)) {
      router.replace(homeForRole(user.role));
    }
  }, [loading, user, pathname, router]);

  if (loading || !user || !canAccess(user.role, pathname)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface text-sm text-on-surface-variant">
        <span className="material-symbols-outlined mr-2 animate-spin">progress_activity</span>
        Preparing operations workspace…
      </div>
    );
  }

  const navItems = NAV_ITEMS.filter((item) => item.roles.includes(user.role));
  const roleLabel = ROLE_LABELS[user.role] ?? user.role;

  function handleLogout() {
    logout();
    router.replace("/login");
  }

  const sidebar = (
    <>
      <div className="flex items-center gap-3.5 px-6 py-6 border-b border-white/10">
        <svg width="36" height="36" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className="shrink-0">
          <path d="M46 18.5C42.2 13.8 36.6 11 30.5 11C19.2 11 10 20.2 10 32C10 43.8 19.2 53 30.5 53C36.6 53 42.2 50.2 46 45.5" stroke="#F4F0E8" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M25 56V26C25 22.134 28.134 19 32 19C35.866 19 39 22.134 39 26V56" stroke="#C5A28C" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M32 6V58" stroke="#C5A28C" strokeWidth="2" strokeLinecap="round" />
          <path d="M25 36C25 31 28 28 32 28C36 28 39 31 39 36" stroke="#C5A28C" strokeWidth="2.5" />
        </svg>
        <div className="flex flex-col">
          <span className="font-display text-lg font-bold tracking-widest text-floral-white">CAELUM</span>
          <span className="text-[10px] uppercase tracking-[0.2em] text-antique-brass font-semibold">Urban Stay</span>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3" aria-label="Operations navigation">
        <p className="px-3 pb-2 pt-2 text-[10px] font-bold uppercase tracking-[0.2em] text-antique-brass">
          Operations
        </p>
        <ul className="flex flex-col gap-1">
          {navItems.map((item) => {
            const active = pathname === item.href;
            const Icon = item.lucideIcon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={`flex items-center gap-3 rounded-sm px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                    active
                      ? "border-l-2 border-antique-brass bg-space-cadet text-white"
                      : "border-l-2 border-transparent text-floral-white/75 hover:bg-white/5 hover:text-floral-white"
                  }`}
                >
                  {Icon ? (
                    <Icon className="h-5 w-5 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                  ) : (
                    <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
                  )}
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-white/10 px-5 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-desert-sand text-xs font-bold text-oxford-blue">
            {initials(user.name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-floral-white">{user.name}</p>
            <p className="truncate text-[11px] text-desert-sand/90">{roleLabel}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Sign out"
            title="Sign out"
            className="rounded-sm p-1.5 text-floral-white/70 transition-colors hover:bg-white/10 hover:text-floral-white"
          >
            <span className="material-symbols-outlined text-[20px]">logout</span>
          </button>
        </div>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-surface">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col bg-oxford-blue text-floral-white lg:flex">
        {sidebar}
      </aside>

      <header className="sticky top-0 z-30 bg-oxford-blue text-floral-white shadow-sm lg:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <svg width="30" height="30" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className="shrink-0">
              <path d="M46 18.5C42.2 13.8 36.6 11 30.5 11C19.2 11 10 20.2 10 32C10 43.8 19.2 53 30.5 53C36.6 53 42.2 50.2 46 45.5" stroke="#F4F0E8" strokeWidth="4.5" strokeLinecap="round" />
              <path d="M25 56V26C25 22.134 28.134 19 32 19C35.866 19 39 22.134 39 26V56" stroke="#C5A28C" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M32 6V58" stroke="#C5A28C" strokeWidth="2" strokeLinecap="round" />
              <path d="M25 36C25 31 28 28 32 28C36 28 39 31 39 36" stroke="#C5A28C" strokeWidth="2.5" />
            </svg>
            <div>
              <p className="font-display text-base font-bold leading-none tracking-wider">CAELUM</p>
              <p className="text-[9px] uppercase tracking-[0.2em] text-antique-brass font-semibold">Urban Stay</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Sign out"
            className="flex items-center gap-1 rounded-sm px-2 py-1.5 text-xs font-bold text-floral-white/80"
          >
            <span className="material-symbols-outlined text-[18px]">logout</span>
            Sign out
          </button>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-2 pb-2" aria-label="Operations navigation">
          {navItems.map((item) => {
            const active = pathname === item.href;
            const Icon = item.lucideIcon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex shrink-0 items-center gap-1.5 rounded-sm px-3 py-2 text-xs font-semibold ${
                  active ? "bg-space-cadet text-white" : "text-floral-white/75"
                }`}
              >
                {Icon ? (
                  <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.8} aria-hidden="true" />
                ) : (
                  <span className="material-symbols-outlined text-[18px]">{item.icon}</span>
                )}
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>

      <div className="lg:pl-64">
        <main className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-10 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
