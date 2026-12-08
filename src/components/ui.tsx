import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link, type LinkProps } from "react-router-dom";
import { clockLabel, readClock } from "../lib/caseClock";
import type { CaseStatus, ClockState } from "../types";
import { Icon } from "./Icon";

/* ───────── Buttons ───────── */

type Variant = "primary" | "dark" | "outline" | "onDark";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-gold text-ink hover:bg-gold-soft",
  dark: "bg-burgundy text-sand hover:bg-burgundy-soft",
  outline: "border border-ink/30 text-ink hover:border-ink hover:bg-sand-deep",
  onDark: "border border-sand/40 text-sand hover:border-sand hover:bg-white/10",
};

const BASE =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold transition-colors";

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      className={`${BASE} ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}

export function ButtonLink({
  variant = "primary",
  className = "",
  ...props
}: LinkProps & { variant?: Variant }) {
  return (
    <Link className={`${BASE} ${VARIANTS[variant]} ${className}`} {...props} />
  );
}

/* ───────── Surfaces ───────── */

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-line bg-card p-5 shadow-[0_1px_2px_rgba(31,29,26,0.04)] ${className}`}
    >
      {children}
    </div>
  );
}

export function PageTitle({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="mb-6">
      {eyebrow && (
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-gold-ink">
          {eyebrow}
        </p>
      )}
      <h1 className="mt-1 text-3xl sm:text-4xl">{title}</h1>
      {children && <p className="mt-2 max-w-2xl text-muted">{children}</p>}
    </div>
  );
}

export function Stat({
  label,
  value,
  note,
}: {
  label: string;
  value: ReactNode;
  note?: string;
}) {
  return (
    <Card className="border-t-[3px] border-t-gold">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 font-display text-3xl font-bold text-ink">{value}</p>
      {note && <p className="mt-1 text-xs text-muted">{note}</p>}
    </Card>
  );
}

/* ───────── Badges ───────── */

type Tone = "neutral" | "accent" | "warn" | "bad";

const TONES: Record<Tone, string> = {
  neutral: "bg-sand-deep text-ink-soft",
  accent: "bg-burgundy-tint text-burgundy",
  warn: "bg-warn-tint text-warn",
  bad: "bg-bad-tint text-bad",
};

export function Badge({
  tone = "neutral",
  children,
}: {
  tone?: Tone;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}

const STATUS_TONE: Record<CaseStatus, Tone> = {
  Received: "neutral",
  "Under review": "accent",
  "Awaiting information": "warn",
  "Under investigation": "accent",
  "Referred for dispute resolution": "accent",
  "Referred to Disciplinary Committee": "accent",
  Closed: "neutral",
};

export function StatusBadge({ status }: { status: CaseStatus }) {
  return <Badge tone={STATUS_TONE[status]}>{status}</Badge>;
}

/** Shows the case clock as colour AND words, never colour alone. */
export function ClockBadge({ clock }: { clock: ClockState }) {
  const r = readClock(clock);
  const tone: Tone =
    r.health === "overdue"
      ? "bad"
      : r.health === "due-soon"
        ? "warn"
        : r.health === "paused"
          ? "neutral"
          : "accent";
  return (
    <Badge tone={tone}>
      {r.health === "overdue" && "⚠ "}
      {clockLabel(r)}
    </Badge>
  );
}

/* ───────── Forms ───────── */

export const inputClass =
  "mt-1.5 block min-h-11 w-full rounded-lg border border-ink/25 bg-white px-3 py-2 text-base text-ink placeholder:text-muted/70 focus:border-burgundy";

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="mb-4 block text-sm font-semibold text-ink">
      {label}
      {children}
      {hint && !error && (
        <span className="mt-1 block text-xs font-normal text-muted">
          {hint}
        </span>
      )}
      {error && (
        <span
          role="alert"
          className="mt-1 block text-xs font-semibold text-bad"
        >
          {error}
        </span>
      )}
    </label>
  );
}

/* ───────── Brand ───────── */

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-3">
      <span
        className={`grid h-10 w-10 place-items-center rounded-xl border ${light ? "border-sand/30 bg-white/5 text-gold-light" : "border-gold/40 bg-burgundy text-gold-light"}`}
      >
        <Icon name="shield" size={22} />
      </span>
      <span className="leading-none">
        <span
          className={`block font-display text-xl font-bold tracking-[0.16em] ${light ? "text-sand" : "text-ink"}`}
        >
          ULINZI
        </span>
        <span
          className={`mt-1 block text-[10px] font-semibold tracking-[0.18em] ${light ? "text-gold-light" : "text-muted"}`}
        >
          CASE MANAGEMENT
        </span>
      </span>
    </span>
  );
}
