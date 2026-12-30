"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useGuestAuth } from "@/components/guest-auth-provider";

const GUEST_NAV = [
  { href: "/guest", label: "Home", icon: "home" },
  { href: "/guest/menu", label: "Room Service", icon: "room_service" },
  { href: "/guest/facilities", label: "Facilities", icon: "spa" },
  { href: "/guest/folio", label: "Express Folio", icon: "receipt_long" },
];

export function GuestShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { session, me, logout } = useGuestAuth();

  const isLogin = pathname === "/guest/login";

  return (
    <div className="min-h-screen bg-surface font-body text-on-surface antialiased flex flex-col items-center">
      <div className="w-full max-w-md min-h-screen bg-surface-container-lowest flex flex-col shadow-xl relative border-x border-outline-variant">
        {!isLogin && session ? (
          <header className="sticky top-0 z-30 bg-oxford-blue text-floral-white px-5 py-3.5 flex items-center justify-between border-b border-antique-brass/40 shadow-sm">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full border border-antique-brass bg-oxford-blue font-display text-base font-bold text-floral-white">
                C
              </div>
              <div>
                <p className="font-display text-sm font-bold leading-none tracking-wider">CAELUM</p>
                <p className="text-[9px] uppercase tracking-[0.2em] text-desert-sand font-semibold">
                  Room {me?.room_number ?? session.room_number}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs font-bold text-floral-white truncate max-w-[140px]">{me?.guest_name ?? "Guest"}</p>
              <button
                type="button"
                onClick={() => {
                  logout();
                  router.replace("/guest/login");
                }}
                className="text-[10px] text-desert-sand hover:underline"
              >
                Sign Out
              </button>
            </div>
          </header>
        ) : null}

        <main className="flex-1 pb-24 p-5 flex flex-col gap-6">{children}</main>

        {!isLogin && session ? (
          <nav className="fixed bottom-0 left-1/2 z-40 w-full max-w-md -translate-x-1/2 bg-oxford-blue border-t border-antique-brass/40 py-2.5 px-4 flex justify-around items-center text-floral-white">
            {GUEST_NAV.map((nav) => {
              const active = pathname === nav.href;
              return (
                <Link
                  key={nav.href}
                  href={nav.href}
                  className={`flex flex-col items-center gap-1 px-3 py-1 rounded-sm text-xs transition-colors ${
                    active ? "text-accent font-bold bg-white/5" : "text-floral-white/70 hover:text-floral-white"
                  }`}
                >
                  <span className="material-symbols-outlined text-[20px]">{nav.icon}</span>
                  <span className="text-[10px] uppercase tracking-wider">{nav.label}</span>
                </Link>
              );
            })}
          </nav>
        ) : null}
      </div>
    </div>
  );
}
