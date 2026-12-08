import { useEffect, useRef, useState } from "react";
import { Icon } from "../components/Icon";
import {
  Button,
  ButtonLink,
  Card,
  Field,
  inputClass,
  PageTitle,
} from "../components/ui";
import { COMPLAINT_CATEGORIES } from "../lib/constants";
import { kes } from "../lib/format";
import { useStore } from "../store/CaseStore";
import type { Complaint, ComplaintCategory } from "../types";

const STEPS = [
  "Your details",
  "The advocate",
  "Your complaint",
  "Documents",
  "Review",
] as const;
const MAX_FILES = 5;
const MAX_MB = 10;

interface FormState {
  complainantName: string;
  email: string;
  phone: string;
  advocateName: string;
  firm: string;
  category: ComplaintCategory | "";
  title: string;
  narrative: string;
  amount: string;
  files: { name: string; size: number }[];
  consent: boolean;
}

const EMPTY: FormState = {
  complainantName: "",
  email: "",
  phone: "",
  advocateName: "",
  firm: "",
  category: "",
  title: "",
  narrative: "",
  amount: "",
  files: [],
  consent: false,
};

type Errors = Partial<Record<string, string>>;

function validate(step: number, f: FormState): Errors {
  const e: Errors = {};
  if (step === 0) {
    if (f.complainantName.trim().length < 2)
      e.complainantName = "Please enter your full name.";
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim()))
      e.email = "Enter a valid email address.";
    if (f.phone.trim() && !/^[+\d][\d\s-]{6,}$/.test(f.phone.trim()))
      e.phone = "Enter a valid phone number, or leave it empty.";
  }
  if (step === 1) {
    if (f.advocateName.trim().length < 3)
      e.advocateName = "Please enter the advocate’s name.";
  }
  if (step === 2) {
    if (!f.category) e.category = "Choose the option that fits best.";
    if (f.title.trim().length < 5)
      e.title = "Give your complaint a short title.";
    if (f.narrative.trim().length < 40)
      e.narrative =
        "Please describe what happened in at least a few sentences (40 characters).";
    if (f.amount.trim() && !(Number(f.amount) >= 0))
      e.amount = "Enter the amount as a number, for example 150000.";
  }
  if (step === 4) {
    if (!f.consent)
      e.consent = "You need to confirm this before you can submit.";
  }
  return e;
}

export default function Submit() {
  const { submitComplaint } = useStore();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [fileError, setFileError] = useState("");
  const [done, setDone] = useState<Complaint | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, [step, done]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  function next() {
    const e = validate(step, form);
    setErrors(e);
    if (Object.keys(e).length === 0) setStep(step + 1);
  }

  function addFiles(list: FileList | null) {
    if (!list) return;
    setFileError("");
    const incoming = Array.from(list);
    const tooBig = incoming.find((f) => f.size > MAX_MB * 1024 * 1024);
    if (tooBig) {
      setFileError(`“${tooBig.name}” is larger than ${MAX_MB} MB.`);
      return;
    }
    const merged = [...form.files];
    for (const f of incoming)
      if (!merged.some((m) => m.name === f.name))
        merged.push({ name: f.name, size: f.size });
    if (merged.length > MAX_FILES) {
      setFileError(`You can attach up to ${MAX_FILES} documents.`);
      return;
    }
    set("files", merged);
  }

  function submit() {
    const e = validate(4, form);
    setErrors(e);
    if (Object.keys(e).length) return;
    const created = submitComplaint({
      complainantName: form.complainantName,
      email: form.email,
      phone: form.phone || undefined,
      advocateName: form.advocateName,
      firm: form.firm || undefined,
      category: form.category as ComplaintCategory,
      title: form.title,
      narrative: form.narrative,
      amountInvolved: form.amount.trim() ? Number(form.amount) : undefined,
      fileNames: form.files.map((x) => x.name),
    });
    setDone(created);
  }

  if (done) return <Confirmation complaint={done} headingRef={headingRef} />;

  return (
    <div className="mx-auto max-w-3xl px-5 py-10">
      <PageTitle eyebrow="Submit a complaint" title={STEPS[step]}>
        {step === 0 &&
          "We use these details only to contact you about your complaint."}
        {step === 1 && "Tell us who your complaint is about."}
        {step === 2 && "Describe what happened in your own words."}
        {step === 3 &&
          "Attach letters, receipts or agreements that support your complaint. This step is optional."}
        {step === 4 && "Check everything before you submit."}
      </PageTitle>

      <Progress step={step} />
      <p className="sr-only" aria-live="polite">
        Step {step + 1} of {STEPS.length}: {STEPS[step]}
      </p>

      <Card className="mt-6">
        <h2 ref={headingRef} tabIndex={-1} className="sr-only">
          {STEPS[step]}
        </h2>

        {step === 0 && (
          <>
            <Field label="Full name" error={errors.complainantName}>
              <input
                className={inputClass}
                value={form.complainantName}
                autoComplete="name"
                onChange={(e) => set("complainantName", e.target.value)}
              />
            </Field>
            <Field
              label="Email address"
              hint="Updates about your complaint are sent here."
              error={errors.email}
            >
              <input
                className={inputClass}
                type="email"
                value={form.email}
                autoComplete="email"
                onChange={(e) => set("email", e.target.value)}
              />
            </Field>
            <Field label="Phone number (optional)" error={errors.phone}>
              <input
                className={inputClass}
                type="tel"
                value={form.phone}
                autoComplete="tel"
                onChange={(e) => set("phone", e.target.value)}
              />
            </Field>
          </>
        )}

        {step === 1 && (
          <>
            <Field label="Advocate’s full name" error={errors.advocateName}>
              <input
                className={inputClass}
                value={form.advocateName}
                onChange={(e) => set("advocateName", e.target.value)}
              />
            </Field>
            <Field label="Law firm (optional)" hint="If you know it.">
              <input
                className={inputClass}
                value={form.firm}
                onChange={(e) => set("firm", e.target.value)}
              />
            </Field>
          </>
        )}

        {step === 2 && (
          <>
            <Field
              label="What is your complaint about?"
              error={errors.category}
            >
              <select
                className={inputClass}
                value={form.category}
                onChange={(e) =>
                  set("category", e.target.value as ComplaintCategory)
                }
              >
                <option value="">Choose one…</option>
                {COMPLAINT_CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Short title" error={errors.title}>
              <input
                className={inputClass}
                value={form.title}
                maxLength={90}
                placeholder="For example: Money from a land sale not paid to me"
                onChange={(e) => set("title", e.target.value)}
              />
            </Field>
            <Field
              label="What happened?"
              hint="Include dates, amounts and what you have already tried."
              error={errors.narrative}
            >
              <textarea
                className={`${inputClass} min-h-40`}
                value={form.narrative}
                onChange={(e) => set("narrative", e.target.value)}
              />
              <span className="mt-1 block text-right text-xs font-normal text-muted">
                {form.narrative.trim().length} characters
              </span>
            </Field>
            <Field
              label="Amount of money involved in KES (optional)"
              error={errors.amount}
            >
              <input
                className={inputClass}
                inputMode="numeric"
                value={form.amount}
                onChange={(e) =>
                  set("amount", e.target.value.replace(/[^\d.]/g, ""))
                }
              />
            </Field>
          </>
        )}

        {step === 3 && (
          <>
            <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-ink/25 bg-sand/60 px-4 py-10 text-center transition-colors hover:border-burgundy hover:bg-burgundy-tint">
              <Icon name="upload" size={28} className="text-burgundy" />
              <span className="font-semibold text-ink">
                Choose documents to attach
              </span>
              <span className="text-sm text-muted">
                PDF, photos or Word files · up to {MAX_FILES} files · {MAX_MB}{" "}
                MB each
              </span>
              <input
                type="file"
                multiple
                accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                className="sr-only"
                onChange={(e) => {
                  addFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
            {fileError && (
              <p role="alert" className="mt-2 text-sm font-semibold text-bad">
                {fileError}
              </p>
            )}
            {form.files.length > 0 && (
              <ul className="mt-4 divide-y divide-line rounded-xl border border-line bg-white">
                {form.files.map((f) => (
                  <li
                    key={f.name}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Icon name="file" size={18} className="text-burgundy" />
                      <span className="truncate font-semibold text-ink">
                        {f.name}
                      </span>
                    </span>
                    <span className="flex items-center gap-3">
                      <span className="text-muted">
                        {(f.size / 1024).toFixed(0)} KB
                      </span>
                      <button
                        type="button"
                        className="min-h-11 px-2 font-semibold text-bad hover:underline"
                        onClick={() =>
                          set(
                            "files",
                            form.files.filter((x) => x.name !== f.name),
                          )
                        }
                      >
                        Remove
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {step === 4 && (
          <>
            <Summary
              title="Your details"
              onEdit={() => setStep(0)}
              rows={[
                ["Name", form.complainantName],
                ["Email", form.email],
                ["Phone", form.phone || "—"],
              ]}
            />
            <Summary
              title="The advocate"
              onEdit={() => setStep(1)}
              rows={[
                ["Name", form.advocateName],
                ["Law firm", form.firm || "—"],
              ]}
            />
            <Summary
              title="Your complaint"
              onEdit={() => setStep(2)}
              rows={[
                ["About", form.category || "—"],
                ["Title", form.title],
                ["Description", form.narrative],
                ["Amount", form.amount ? kes(Number(form.amount)) : "—"],
              ]}
            />
            <Summary
              title="Documents"
              onEdit={() => setStep(3)}
              rows={[
                [
                  "Attached",
                  form.files.length
                    ? form.files.map((x) => x.name).join(", ")
                    : "None",
                ],
              ]}
            />

            <label className="mt-2 flex items-start gap-3 rounded-xl border border-line bg-white p-4 text-sm text-ink">
              <input
                type="checkbox"
                className="mt-1 h-5 w-5 accent-burgundy"
                checked={form.consent}
                onChange={(e) => set("consent", e.target.checked)}
              />
              <span>
                I confirm the information I have given is true to the best of my
                knowledge, and I agree that the Commission may use it to handle
                my complaint.
                {errors.consent && (
                  <span
                    role="alert"
                    className="mt-1 block font-semibold text-bad"
                  >
                    {errors.consent}
                  </span>
                )}
              </span>
            </label>
          </>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
          {step > 0 ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => setStep(step - 1)}
            >
              Back
            </Button>
          ) : (
            <span />
          )}
          {step < STEPS.length - 1 ? (
            <Button type="button" onClick={next}>
              Continue <Icon name="arrow" size={18} />
            </Button>
          ) : (
            <Button type="button" onClick={submit}>
              Submit complaint
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}

function Progress({ step }: { step: number }) {
  return (
    <ol className="flex gap-2" aria-label="Progress">
      {STEPS.map((label, i) => (
        <li
          key={label}
          className="flex-1"
          aria-current={i === step ? "step" : undefined}
        >
          <div
            className={`h-1.5 rounded-full ${i <= step ? "bg-burgundy" : "bg-sand-deep"}`}
          />
          <p
            className={`mt-1.5 hidden text-xs font-semibold sm:block ${i === step ? "text-ink" : "text-muted"}`}
          >
            {i + 1}. {label}
          </p>
        </li>
      ))}
    </ol>
  );
}

function Summary({
  title,
  rows,
  onEdit,
}: {
  title: string;
  rows: [string, string][];
  onEdit: () => void;
}) {
  return (
    <section className="mb-4 rounded-xl border border-line bg-white p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base">{title}</h3>
        <button
          type="button"
          onClick={onEdit}
          className="min-h-11 px-2 text-sm font-semibold text-gold-ink hover:underline"
        >
          Change
        </button>
      </div>
      <dl className="mt-1 space-y-1 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="grid gap-1 sm:grid-cols-[130px_1fr]">
            <dt className="text-muted">{k}</dt>
            <dd className="break-words font-medium text-ink">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable */
    }
  }
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-3">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted">
          {label}
        </p>
        <p className="font-display text-2xl font-bold tracking-wider text-ink">
          {value}
        </p>
      </div>
      <Button type="button" variant="outline" onClick={copy}>
        {copied ? "Copied" : "Copy"}
      </Button>
    </div>
  );
}

function Confirmation({
  complaint,
  headingRef,
}: {
  complaint: Complaint;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  return (
    <div className="mx-auto max-w-2xl px-5 py-10">
      <div className="mb-6 flex items-center gap-3">
        <span className="grid h-12 w-12 place-items-center rounded-full bg-burgundy text-gold-light">
          <Icon name="check" size={26} />
        </span>
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-gold-ink">
            Complaint received
          </p>
          <h1 ref={headingRef} tabIndex={-1} className="text-3xl sm:text-4xl">
            Thank you. Your complaint is in.
          </h1>
        </div>
      </div>

      <Card>
        <p className="mb-4 text-muted">
          Keep these two details. You need both to follow your complaint.
        </p>
        <div className="space-y-3">
          <CopyRow label="Reference number" value={complaint.reference} />
          <CopyRow
            label="Private tracking code"
            value={complaint.trackingCode}
          />
        </div>
        <p className="mt-4 flex items-start gap-2 rounded-lg bg-warn-tint p-3 text-sm font-semibold text-warn">
          <Icon name="alert" size={18} className="mt-0.5" />
          Save your tracking code now. For your privacy it is shown only once
          and cannot be recovered.
        </p>

        <h2 className="mt-6 text-xl">What happens next</h2>
        <ol className="mt-2 space-y-2 text-sm text-ink-soft">
          <li>
            1. An officer reviews your complaint and may contact you for more
            information.
          </li>
          <li>
            2. The case moves to the right next step. You will see each update
            when you track it.
          </li>
          <li>
            3. You will be told the outcome when a decision or referral is made.
          </li>
        </ol>

        <div className="mt-6 flex flex-wrap gap-3">
          <ButtonLink to="/track">
            <Icon name="search" size={18} /> Track this complaint
          </ButtonLink>
          <ButtonLink to="/" variant="outline">
            Back to home
          </ButtonLink>
        </div>
      </Card>
    </div>
  );
}
