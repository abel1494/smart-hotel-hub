"use client";

import { useEffect } from "react";

export const inputClass =
  "w-full rounded-sm border border-outline bg-surface-container-lowest px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary";
export const labelClass =
  "flex flex-col gap-1.5 text-xs font-bold uppercase tracking-wider text-on-surface-variant";
export const primaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-sm bg-primary px-4 py-2.5 text-sm font-bold text-on-primary transition-colors hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50";
export const secondaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-sm border border-outline bg-surface-container-lowest px-4 py-2.5 text-sm font-bold text-on-surface transition-colors hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-50";

type BadgeTone = "neutral" | "success" | "warning" | "error" | "dark" | "sand";

const toneClasses: Record<BadgeTone, string> = {
  neutral: "bg-surface-variant text-on-surface-variant",
  success: "bg-success-container text-on-success-container",
  warning: "bg-warning-container text-on-warning-container",
  error: "bg-error-container text-on-error-container",
  dark: "bg-oxford-blue text-floral-white",
  sand: "bg-surface-container text-on-surface",
};

export function Badge({
  tone = "neutral",
  children,
  className = "",
}: {
  tone?: BadgeTone;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-sm px-2 py-1 text-[11px] font-bold uppercase tracking-wide tabular-nums ${toneClasses[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function PageHeader({
  title,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 border-b border-outline-variant pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-oxford-blue">{title}</h1>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Modal({
  open,
  title,
  eyebrow,
  onClose,
  children,
  footer,
  wide = false,
}: {
  open: boolean;
  title: string;
  eyebrow?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close modal"
        onClick={onClose}
        className="absolute inset-0 bg-oxford-blue/55 backdrop-blur-[1px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative max-h-[90vh] w-full overflow-y-auto rounded-lg border border-outline bg-surface-container-lowest shadow-xl ${
          wide ? "max-w-2xl" : "max-w-md"
        }`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-outline-variant px-6 py-5">
          <div>
            {eyebrow ? (
              <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.18em] text-on-surface-variant">
                {eyebrow}
              </p>
            ) : null}
            <h2 className="font-display text-xl font-bold text-oxford-blue">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-on-surface-variant transition-colors hover:text-oxford-blue"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
        {footer ? (
          <div className="flex flex-wrap justify-end gap-2 border-t border-outline-variant px-6 py-4">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function Toast({
  message,
  tone = "success",
  onClose,
}: {
  message: string;
  tone?: "success" | "error";
  onClose: () => void;
}) {
  useEffect(() => {
    const timer = setTimeout(onClose, 4500);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div
      role="status"
      className={`fixed bottom-5 right-5 z-[60] flex max-w-sm items-start gap-2 rounded-sm border px-4 py-3 text-sm shadow-lg ${
        tone === "success"
          ? "border-success/30 bg-success-container text-on-success-container"
          : "border-error/30 bg-error-container text-on-error-container"
      }`}
    >
      <span className="material-symbols-outlined text-[18px]">
        {tone === "success" ? "check_circle" : "error"}
      </span>
      <span className="flex-1">{message}</span>
      <button type="button" onClick={onClose} aria-label="Dismiss notification">
        <span className="material-symbols-outlined text-[16px]">close</span>
      </button>
    </div>
  );
}

export function LoadingBlock({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-sm text-on-surface-variant">
      <span className="material-symbols-outlined animate-spin text-[20px]">progress_activity</span>
      {label}
    </div>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-sm border border-error/30 bg-error-container px-4 py-3 text-sm text-on-error-container"
    >
      <span className="material-symbols-outlined text-[18px]">error</span>
      <span>{message}</span>
    </div>
  );
}

export function EmptyState({ icon, title, hint }: { icon: string; title: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-sm border border-dashed border-outline px-4 py-12 text-center">
      <span className="material-symbols-outlined text-[32px] text-on-surface-variant/70">{icon}</span>
      <p className="text-sm font-bold text-on-surface">{title}</p>
      {hint ? <p className="text-xs text-on-surface-variant">{hint}</p> : null}
    </div>
  );
}
