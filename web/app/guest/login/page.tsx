"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useGuestAuth } from "@/components/guest-auth-provider";
import { ErrorBanner, inputClass, labelClass, primaryButtonClass } from "@/components/ui";

export default function GuestLoginPage() {
  const { session, loading, verifyPin } = useGuestAuth();
  const router = useRouter();
  const [roomNumber, setRoomNumber] = useState("");
  const [pin, setPin] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!loading && session) router.replace("/guest");
  }, [loading, session, router]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await verifyPin(roomNumber, pin);
      router.replace("/guest");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid room number or PIN.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-1 flex-col justify-center items-center py-10">
      <section className="flex w-full flex-col gap-6 rounded-lg border border-outline bg-surface-container-lowest p-6 shadow-sm">
        <header className="flex flex-col items-center gap-2 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full border border-antique-brass bg-oxford-blue font-display text-2xl font-bold text-floral-white">
            C
          </div>
          <h1 className="font-display text-2xl font-bold text-oxford-blue">Caelum Urban Stay</h1>
          <p className="text-xs text-on-surface-variant">Enter your room number and 6-digit access PIN</p>
        </header>

        <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
          {error ? <ErrorBanner message={error} /> : null}

          <label className={labelClass}>
            Room Number
            <input
              className={inputClass}
              value={roomNumber}
              onChange={(e) => setRoomNumber(e.target.value)}
              placeholder="e.g. 101"
              inputMode="numeric"
              autoComplete="off"
              required
            />
          </label>

          <label className={labelClass}>
            6-Digit Access PIN
            <input
              className={`${inputClass} text-center text-lg tracking-[0.4em]`}
              type="password"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="••••••"
              autoComplete="one-time-code"
              required
            />
          </label>

          <button type="submit" className={primaryButtonClass} disabled={submitting}>
            {submitting ? "Signing in…" : "Access Guest Hub"}
          </button>
        </form>

        <p className="text-center text-[11px] text-on-surface-variant">
          Your PIN was sent to your email upon check-in. Contact front desk for assistance.
        </p>
      </section>
    </div>
  );
}
