import type { Metadata } from "next";
import { GuestShell } from "@/components/guest-shell";
import { GuestAuthProvider } from "@/components/guest-auth-provider";

export const metadata: Metadata = {
  title: "Guest Hub",
};

export default function GuestLayout({ children }: { children: React.ReactNode }) {
  return (
    <GuestAuthProvider>
      <GuestShell>{children}</GuestShell>
    </GuestAuthProvider>
  );
}
