import { useMemo, useState, type FormEvent } from "react";
import { Badge, Button, Card, PageTitle, StatusBadge } from "../../components/ui";
import { CLOCK_STAGES } from "../../lib/constants";
import { clockLabel, readClock } from "../../lib/caseClock";
import { shortDate } from "../../lib/format";
import { useStore } from "../../store/CaseStore";

export default function CaseClocks() {
  const { complaints, canEdit, setStage, pauseClock, resumeClock } = useStore();
  const [reasons, setReasons] = useState<Record<string, string>>({});

  const active = useMemo(
    () =>
      complaints
        .filter((complaint) => !complaint.archivedAt && complaint.status !== "Closed")
        .map((complaint) => ({ complaint, reading: readClock(complaint.clock) }))
        .sort((a, b) => a.reading.daysLeft - b.reading.daysLeft),
    [complaints],
  );

  function submitPause(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    const reason = reasons[id] ?? "";
    if (!reason.trim()) return;
    pauseClock(id, reason);
    setReasons((current) => ({ ...current, [id]: "" }));
  }

  return (
    <div className="py-2">
      <PageTitle eyebrow="Staff workspace" title="Case clocks">
        Clock targets are demo placeholders. Confirm official service timelines before operational use.
      </PageTitle>

      <div className="space-y-4">
        {active.map(({ complaint, reading }) => {
          const paused = reading.health === "paused";
          const progress = Math.min(100, Math.max(0, reading.used * 100));
          return (
            <Card key={complaint.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-muted">{complaint.reference} · {shortDate(complaint.createdAt)}</p>
                  <h2 className="mt-1 text-xl">{complaint.title}</h2>
                  <p className="mt-1 text-sm text-muted">{complaint.owner ?? "Unassigned"} · {complaint.clock.stage}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={complaint.status} />
                  <Badge tone={reading.health === "overdue" ? "bad" : reading.health === "due-soon" ? "warn" : "neutral"}>
                    {clockLabel(reading)}
                  </Badge>
                </div>
              </div>

              <div className="mt-4">
                <div className="flex justify-between text-xs text-muted">
                  <span>{reading.targetDays} day target</span>
                  <span>Due {reading.dueAt.toLocaleDateString("en-KE")}</span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-sand-deep" aria-label={`${Math.round(progress)}% of clock target elapsed`}>
                  <div className={`h-2 rounded-full ${reading.health === "overdue" ? "bg-bad" : reading.health === "due-soon" ? "bg-warn" : "bg-gold"}`} style={{ width: `${progress}%` }} />
                </div>
              </div>

              {paused && complaint.clock.pauseReason && (
                <p className="mt-3 rounded-lg bg-sand/70 p-3 text-sm text-ink-soft">
                  Pause reason: {complaint.clock.pauseReason}
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-line pt-4">
                <label className="text-sm font-semibold text-ink">
                  Stage
                  <select
                    className="mt-1 block min-h-11 rounded-lg border border-ink/25 bg-white px-3 py-2"
                    value={complaint.clock.stage}
                    disabled={!canEdit || paused}
                    onChange={(event) => setStage(complaint.id, event.target.value as typeof complaint.clock.stage)}
                  >
                    {CLOCK_STAGES.map((stage) => <option key={stage}>{stage}</option>)}
                  </select>
                </label>
                {paused ? (
                  <Button type="button" disabled={!canEdit} onClick={() => resumeClock(complaint.id)}>Resume clock</Button>
                ) : (
                  <form onSubmit={(event) => submitPause(event, complaint.id)} className="flex flex-wrap items-end gap-2">
                    <label className="text-sm font-semibold text-ink">
                      Pause reason
                      <input
                        className="mt-1 block min-h-11 rounded-lg border border-ink/25 bg-white px-3 py-2"
                        value={reasons[complaint.id] ?? ""}
                        disabled={!canEdit}
                        onChange={(event) => setReasons((current) => ({ ...current, [complaint.id]: event.target.value }))}
                        placeholder="Required"
                      />
                    </label>
                    <Button type="submit" variant="outline" disabled={!canEdit || !(reasons[complaint.id] ?? "").trim()}>Pause clock</Button>
                  </form>
                )}
              </div>
            </Card>
          );
        })}
        {active.length === 0 && <Card>No active case clocks.</Card>}
      </div>
    </div>
  );
}
