import { COMPLAINT_CATEGORIES } from '../lib/constants'
import { Icon, type IconName } from '../components/Icon'
import { Badge, ButtonLink, Card } from '../components/ui'

const STEPS: { icon: IconName; title: string; text: string }[] = [
  { icon: 'file', title: 'Submit your complaint', text: 'Tell us what happened and attach any documents that support your complaint.' },
  { icon: 'search', title: 'Initial review', text: 'An officer checks your complaint and may ask you for more information.' },
  { icon: 'scale', title: 'Investigation', text: 'The facts are assessed and the case moves to the right next step.' },
  { icon: 'check', title: 'Follow the outcome', text: 'Use your reference and tracking code to see progress at any time.' },
]

const FAQ = [
  ['Who can submit a complaint?', 'Any member of the public who has a concern about the professional conduct of an advocate.'],
  ['What should I prepare?', 'Your contact details, the advocate’s name, what happened and when, and any letters, receipts or agreements.'],
  ['How do I track my complaint?', 'After submitting you receive a reference number and a private tracking code. You need both to see your case.'],
  ['Does a complaint mean the advocate is guilty?', 'No. A complaint is an allegation. Only the proper legal process can make a finding, and ULINZI never decides this.'],
]

const TIMELINE = [
  { label: 'Complaint received', done: true },
  { label: 'Assigned to an officer', done: true },
  { label: 'Investigation opened', done: true, current: true },
  { label: 'Outcome', done: false },
]

export default function Home() {
  return (
    <>
      <section className="on-dark bg-burgundy text-sand">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-14 md:grid-cols-[1.1fr_1fr] md:py-20">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-sand/25 px-3 py-1 text-xs font-bold tracking-[0.14em] text-gold-light">
              <span className="h-1.5 w-1.5 rounded-full bg-gold-light" /> PUBLIC COMPLAINTS PORTAL
            </span>
            <h1 className="mt-5 text-5xl text-sand sm:text-6xl lg:text-[4.25rem]">
              Your voice deserves <em className="font-bold not-italic text-gold-light">to be heard.</em>
            </h1>
            <p className="mt-5 max-w-lg text-lg text-sand/85">
              A clear, secure way to raise a complaint about an advocate in Kenya and follow it, step by step, until it is resolved.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink to="/submit">Submit a complaint <Icon name="arrow" size={18} /></ButtonLink>
              <ButtonLink to="/track" variant="onDark"><Icon name="search" size={18} /> Track a complaint</ButtonLink>
            </div>
            <p className="mt-6 flex items-center gap-2 text-sm text-sand/65">
              <Icon name="lock" size={16} /> Prototype. Please use sample details only.
            </p>
          </div>

          {/* A look at what a complainant sees once a case is open */}
          <div className="relative mx-auto w-full max-w-md pb-28" aria-hidden="true">
            <div className="-rotate-2 rounded-2xl bg-card p-5 text-ink shadow-[0_24px_60px_-12px_rgba(0,0,0,0.45)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold tracking-widest text-muted">CASE ULZ-1042</span>
                <Badge tone="accent">Under investigation</Badge>
              </div>
              <p className="mt-2 font-display text-xl font-bold">Delay in remitting client funds</p>
              <ol className="mt-4 space-y-3">
                {TIMELINE.map((t) => (
                  <li key={t.label} className="flex items-center gap-3 text-sm">
                    <span
                      className={`grid h-6 w-6 place-items-center rounded-full border text-xs ${
                        t.done ? 'border-burgundy bg-burgundy text-sand' : 'border-line bg-sand text-muted'
                      } ${t.current ? 'ring-4 ring-gold/30' : ''}`}
                    >
                      {t.done ? <Icon name="check" size={13} /> : ''}
                    </span>
                    <span className={t.done ? 'font-semibold text-ink' : 'text-muted'}>{t.label}</span>
                  </li>
                ))}
              </ol>
              <div className="mt-4">
                <div className="flex justify-between text-xs font-semibold text-muted">
                  <span>Current stage</span><span>8 days left</span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-sand-deep"><div className="h-2 w-[72%] rounded-full bg-gold" /></div>
              </div>
            </div>
            <div className="absolute -bottom-0 -left-2 max-w-[17rem] rotate-1 rounded-xl border border-sand/20 bg-burgundy-soft p-3 text-sm text-sand shadow-xl sm:-left-6">
              <p className="flex items-center gap-2 font-semibold text-gold-light"><Icon name="spark" size={15} /> Triage suggestion</p>
              <p className="mt-1 text-sand/90">Withholding client funds · 86% match. An officer reviews every suggestion.</p>
            </div>
          </div>
        </div>
      </section>
      <section className="border-b border-line bg-card">
        <div className="mx-auto grid max-w-6xl gap-4 px-5 py-5 sm:grid-cols-3">
          {[
            ['lock', 'Privacy first', 'Your details stay confidential.'],
            ['scale', 'Fair process', 'A complaint is an allegation, not a finding.'],
            ['users', 'People decide', 'Software assists officers. It never decides.'],
          ].map(([icon, t, d]) => (
            <div key={t} className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-burgundy-tint text-burgundy"><Icon name={icon as IconName} /></span>
              <p className="text-sm"><strong className="block text-ink">{t}</strong>{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-14">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-gold-ink">The complaint journey</p>
        <h2 className="mt-1 text-4xl">How it works</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <Card key={s.title} className="relative">
              <span className="absolute right-5 top-4 font-display text-3xl font-bold text-gold/50">0{i + 1}</span>
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-burgundy-tint text-burgundy"><Icon name={s.icon} /></span>
              <h3 className="mt-4 text-lg">{s.title}</h3>
              <p className="mt-1 text-sm text-muted">{s.text}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="border-y border-line bg-sand-deep/60">
        <div className="mx-auto max-w-6xl px-5 py-14">
          <h2 className="text-3xl">What you can complain about</h2>
          <p className="mt-2 max-w-2xl text-muted">Common reasons people contact the Commission about an advocate.</p>
          <ul className="mt-6 flex flex-wrap gap-2">
            {COMPLAINT_CATEGORIES.filter((c) => c !== 'Other').map((c) => (
              <li key={c} className="rounded-full border border-line bg-card px-4 py-2 text-sm font-semibold text-ink">{c}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-5 py-14">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-gold-ink">Support</p>
        <h2 className="mt-1 text-4xl">Frequently asked questions</h2>
        <div className="mt-6">
          {FAQ.map(([q, a]) => (
            <details key={q} className="border-b border-line py-1">
              <summary className="min-h-11 py-3 font-semibold text-ink">{q}</summary>
              <p className="pb-4 text-muted">{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="on-dark bg-burgundy text-sand">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-5 py-12 md:flex-row md:items-center">
          <div>
            <h2 className="text-3xl text-sand sm:text-4xl">Have a concern about an advocate?</h2>
            <p className="mt-2 max-w-xl text-sand/80">It takes a few minutes. You will get a reference number and a private code to follow your case.</p>
          </div>
          <ButtonLink to="/submit">Start a complaint <Icon name="arrow" size={18} /></ButtonLink>
        </div>
      </section>
    </>
  )
}