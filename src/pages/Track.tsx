import { useState, type FormEvent } from "react";
import { Icon } from "../components/Icon";
import {
  Button,
  Card,
  Field,
  inputClass,
  PageTitle,
  StatusBadge,
} from "../components/ui";
import { STATUS_HINTS } from "../lib/constants";
import { dateTime, shortDate } from "../lib/format";
import { useStore, type PublicTrackingResult } from "../store/CaseStore";

/** "1042" or "ulz 1042" -> "ULZ-1042" */
function cleanReference(raw: string): string {
  const t = raw.trim().toUpperCase().replace(/\s+/g, "");
  if (/^\d+$/.test(t)) return `ULZ-${t}`;
  if (/^ULZ\d+$/.test(t)) return `ULZ-${t.slice(3)}`;
  return t;
}

/** "k7q4m2" -> "K7Q-4M2" */
function cleanCode(raw: string): string {
  const t = raw.trim().toUpperCase().replace(/[\s-]/g, "");
  return t.length === 6
    ? `${t.slice(0, 3)}-${t.slice(3)}`
    : raw.trim().toUpperCase();
}

export default function Track() {
  const { findForTracking } = useStore();
  const [reference, setReference] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<PublicTrackingResult | null>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!reference.trim() || !code.trim()) {
      setError("Enter both your reference number and your tracking code.");
      setResult(null);
      return;
    }
    const found = findForTracking(cleanReference(reference), cleanCode(code));
    if (found) {
      setResult(found);
      setError("");
    } else {
      setResult(null);
      setError(
        "We could not find a complaint with that reference and code. Please check both and try again.",
      );
    }
  }

  const events = result ? result.audit.filter((a) => a.public) : [];

  return (
    <div className="mx-auto max-w-3xl px-5 py-10">
      <PageTitle eyebrow="Track a complaint" title="Where is my complaint?">
        Enter the reference number and private tracking code you received when
        you submitted.
      </PageTitle>

      <Card>
        <form onSubmit={submit} noValidate>
          <div className="grid gap-x-4 sm:grid-cols-2">
            <Field label="Reference number" hint="For example ULZ-1042">
              <input
                className={inputClass}
                value={reference}
                autoComplete="off"
                onChange={(e) => {
                  setReference(e.target.value);
                  setError("");
                }}
              />
            </Field>
            <Field label="Tracking code" hint="For example K7Q-4M2">
              <input
                className={`${inputClass} uppercase`}
                value={code}
                autoComplete="off"
                onChange={(e) => {
                  setCode(e.target.value);
                  setError("");
                }}
              />
            </Field>
          </div>
          {error && (
            <p
              role="alert"
              className="mb-3 rounded-lg bg-bad-tint p-3 text-sm font-semibold text-bad"
            >
              {error}
            </p>
          )}
          <Button type="submit">
            <Icon name="search" size={18} /> Find my complaint
          </Button>
        </form>
      </Card>

      {result && (
        <Card className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted">
              {result.reference}
            </p>
            <StatusBadge status={result.status} />
          </div>
          <h2 className="mt-2 text-2xl">{result.title}</h2>
          <p className="mt-1 text-sm text-muted">
            {result.category} · Submitted {shortDate(result.createdAt)}
          </p>

          <div
            className={`mt-5 rounded-xl p-4 text-sm ${result.status === "Awaiting information" ? "bg-warn-tint text-warn" : "bg-burgundy-tint text-burgundy"}`}
          >
            <p className="font-bold">What this means</p>
            <p className="mt-1 font-medium">{STATUS_HINTS[result.status]}</p>
          </div>

          <h3 className="mt-6 text-lg">Progress</h3>
          <ol className="mt-3 border-l-2 border-line pl-5">
            {[...events].reverse().map((ev, i) => (
              <li key={ev.id} className="relative pb-5 last:pb-0">
                <span
                  className={`absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 ${i === 0 ? "border-gold bg-gold" : "border-burgundy bg-card"}`}
                />
                <p className="font-semibold text-ink">{ev.action}</p>
                <p className="text-xs text-muted">{dateTime(ev.at)}</p>
              </li>
            ))}
          </ol>

          <p className="mt-6 text-xs text-muted">
            Only updates meant for you are shown here. Internal notes are never
            displayed.
          </p>
        </Card>
      )}
    </div>
  );
}
