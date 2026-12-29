"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-provider";
import { homeForRole } from "@/lib/roles";

export default function LoginPage() {
  const { user, loading, login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!loading && user) router.replace(homeForRole(user.role));
  }, [loading, user, router]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const signedIn = await login(email.trim(), password);
      router.replace(homeForRole(signedIn.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-surface p-6">
      <section className="flex w-full max-w-md flex-col gap-7 rounded-lg border border-outline bg-surface-container-lowest p-8 shadow-sm sm:p-10">
        <header className="flex flex-col items-center gap-3 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full border border-antique-brass bg-oxford-blue font-display text-3xl font-bold text-floral-white">
            C
          </div>
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-oxford-blue">
              Caelum Urban Stay
            </h1>
            <p className="mt-1 font-body text-sm italic text-on-surface-variant">
              Above the Bustle, Beyond Comfort
            </p>
          </div>
          <p className="font-body text-sm text-on-surface-variant">
            Sign in to access hospitality operations
          </p>
        </header>

        <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
          {error ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-sm border border-error/30 bg-error-container px-3 py-2.5 text-sm text-on-error-container"
            >
              <span className="material-symbols-outlined text-[18px]">error</span>
              <span>{error}</span>
            </div>
          ) : null}

          <label className="flex flex-col gap-1.5">
            <span className="font-body text-xs font-bold uppercase tracking-wider text-on-surface-variant">
              Staff Email
            </span>
            <div className="relative">
              <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[20px] text-on-surface-variant">
                mail
              </span>
              <input
                id="staff-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="name@caelumstay.com"
                className="w-full rounded-sm border border-outline bg-surface-container-lowest py-2.5 pl-10 pr-3 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-body text-xs font-bold uppercase tracking-wider text-on-surface-variant">
              Password
            </span>
            <div className="relative">
              <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[20px] text-on-surface-variant">
                lock
              </span>
              <input
                id="staff-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-sm border border-outline bg-surface-container-lowest py-2.5 pl-10 pr-10 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-oxford-blue"
              >
                <span className="material-symbols-outlined text-[20px]">
                  {showPassword ? "visibility_off" : "visibility"}
                </span>
              </button>
            </div>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="mt-1 flex w-full items-center justify-center gap-2 rounded-sm bg-primary px-4 py-3 text-sm font-bold text-on-primary transition-colors hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Signing in…" : "Sign In"}
            {!submitting ? <span className="material-symbols-outlined text-[18px]">arrow_forward</span> : null}
          </button>
        </form>

        <p className="border-t border-outline-variant pt-5 text-center text-xs text-on-surface-variant">
          Access restricted to authorized staff. Contact the duty manager if you need help.
        </p>
      </section>
    </main>
  );
}
