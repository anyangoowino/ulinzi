import { useMemo, useState, type FormEvent } from "react";
import { CASE_STATUSES } from "../../lib/constants";
import { dateTime, shortDate } from "../../lib/format";
import { useStore } from "../../store/CaseStore";
import { OFFICERS } from "../../lib/constants";
import { Badge, Button, Card, ClockBadge, PageTitle, StatusBadge } from "../../components/ui";

export default function CaseQueue() {
  const {
    complaints,
    advocates,
    user,
    canEdit,
    canAssign,
    setStatus,
    assign,
    addNote,
    reviewAi,
    archiveCase,
  } = useStore();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All active");
  const [notes, setNotes] = useState<Record<string, string>>({});

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return complaints
      .filter((complaint) =>
        statusFilter === "Archived"
          ? Boolean(complaint.archivedAt)
          : !complaint.archivedAt &&
            (statusFilter === "All active" || complaint.status === statusFilter),
      )
      .filter((complaint) => {
        if (!needle) return true;
        const advocate = advocates.find((item) => item.id === complaint.advocateId);
        return [
          complaint.reference,
          complaint.title,
          complaint.complainant.displayName,
          advocate?.name ?? "",
          complaint.owner ?? "",
        ].some((value) => value.toLowerCase().includes(needle));
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [complaints, advocates, query, statusFilter]);

  function submitNote(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    const text = notes[id] ?? "";
    if (!text.trim()) return;
    addNote(id, "note", text);
    setNotes((current) => ({ ...current, [id]: "" }));
  }

  return (
    <div className="py-2">
      <PageTitle eyebrow="Staff workspace" title="Case queue">
        Search complaints, review their history, and make updates according to your role.
      </PageTitle>

      <Card className="mb-5">
        <div className="grid gap-4 sm:grid-cols-[1fr_240px]">
          <label className="text-sm font-semibold text-ink">
            Search cases
            <input
              className="mt-1.5 block min-h-11 w-full rounded-lg border border-ink/25 bg-white px-3 py-2 text-base text-ink"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Reference, title, complainant, advocate..."
            />
          </label>
          <label className="text-sm font-semibold text-ink">
            Show
            <select
              className="mt-1.5 block min-h-11 w-full rounded-lg border border-ink/25 bg-white px-3 py-2 text-base text-ink"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option>All active</option>
              <option>Archived</option>
              {CASE_STATUSES.map((status) => <option key={status}>{status}</option>)}
            </select>
          </label>
        </div>
        <p className="mt-3 text-xs text-muted">{filtered.length} case{filtered.length === 1 ? "" : "s"}</p>
      </Card>

      <div className="space-y-4">
        {filtered.map((complaint) => {
          const advocate = advocates.find((item) => item.id === complaint.advocateId);
          const archived = Boolean(complaint.archivedAt);
          return (
            <Card key={complaint.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted">
                    {complaint.reference} · Submitted {shortDate(complaint.createdAt)}
                  </p>
                  <h2 className="mt-1 text-xl">{complaint.title}</h2>
                  <p className="mt-1 text-sm text-muted">
                    {complaint.complainant.displayName} · {advocate?.name ?? "Advocate not recorded"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {archived ? <Badge>Archived</Badge> : <StatusBadge status={complaint.status} />}
                  <ClockBadge clock={complaint.clock} />
                </div>
              </div>

              <details className="mt-4 border-t border-line pt-3">
                <summary className="min-h-11 py-2 text-sm font-semibold text-gold-ink">
                  Case details and actions
                </summary>
                <div className="grid gap-5 pt-3 lg:grid-cols-2">
                  <section>
                    <h3 className="text-base">Complaint</h3>
                    <p className="mt-2 whitespace-pre-wrap text-sm text-ink-soft">{complaint.narrative}</p>
                    <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                      <div><dt className="text-muted">Category</dt><dd className="font-semibold text-ink">{complaint.category}</dd></div>
                      <div><dt className="text-muted">Complainant email</dt><dd className="break-all font-semibold text-ink">{complaint.complainant.email}</dd></div>
                    </dl>
                    <h3 className="mt-5 text-base">Audit history</h3>
                    <ol className="mt-2 space-y-2 border-l-2 border-line pl-4">
                      {[...complaint.audit].reverse().map((entry) => (
                        <li key={entry.id} className="text-sm">
                          <p className="font-semibold text-ink">{entry.action}</p>
                          <p className="text-xs text-muted">{entry.actor} · {dateTime(entry.at)}</p>
                        </li>
                      ))}
                    </ol>
                  </section>

                  <section className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="text-sm font-semibold text-ink">
                        Case status
                        <select
                          className="mt-1 block min-h-11 w-full rounded-lg border border-ink/25 bg-white px-3 py-2"
                          value={complaint.status}
                          disabled={!canEdit || archived}
                          onChange={(event) => setStatus(complaint.id, event.target.value as typeof complaint.status)}
                        >
                          {CASE_STATUSES.map((status) => <option key={status}>{status}</option>)}
                        </select>
                      </label>
                      <label className="text-sm font-semibold text-ink">
                        Assigned officer
                        <select
                          className="mt-1 block min-h-11 w-full rounded-lg border border-ink/25 bg-white px-3 py-2"
                          value={complaint.owner ?? ""}
                          disabled={!canAssign || archived}
                          onChange={(event) => assign(complaint.id, event.target.value || null)}
                        >
                          <option value="">Unassigned</option>
                          {OFFICERS.map((officer) => <option key={officer}>{officer}</option>)}
                        </select>
                      </label>
                    </div>

                    {complaint.ai && (
                      <div className="rounded-xl border border-line bg-sand/60 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-base">Triage suggestion</h3>
                          <Badge tone={complaint.ai.status === "pending" ? "warn" : "neutral"}>
                            {complaint.ai.status}
                          </Badge>
                        </div>
                        <p className="mt-2 text-sm font-semibold text-ink">{complaint.ai.category} · {Math.round(complaint.ai.confidence * 100)}% match</p>
                        <p className="mt-1 text-sm text-muted">{complaint.ai.summary}</p>
                        {complaint.ai.missingInfo.length > 0 && (
                          <ul className="mt-2 list-disc pl-5 text-sm text-muted">
                            {complaint.ai.missingInfo.map((item) => <li key={item}>{item}</li>)}
                          </ul>
                        )}
                        {complaint.ai.status === "pending" && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            <Button type="button" disabled={!canEdit || archived} onClick={() => reviewAi(complaint.id, "approved")}>Approve suggestion</Button>
                            <Button type="button" variant="outline" disabled={!canEdit || archived} onClick={() => reviewAi(complaint.id, "rejected")}>Reject</Button>
                          </div>
                        )}
                      </div>
                    )}

                    {complaint.notes.length > 0 && (
                      <div>
                        <h3 className="text-base">Internal notes</h3>
                        <ul className="mt-2 space-y-2">
                          {complaint.notes.map((note) => (
                            <li key={note.id} className="rounded-lg bg-sand/60 p-3 text-sm">
                              <p className="whitespace-pre-wrap">{note.text}</p>
                              <p className="mt-1 text-xs text-muted">{note.author} · {dateTime(note.at)}</p>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <form onSubmit={(event) => submitNote(event, complaint.id)}>
                      <label className="block text-sm font-semibold text-ink">
                        Add internal note
                        <textarea
                          className="mt-1 block min-h-20 w-full rounded-lg border border-ink/25 bg-white px-3 py-2"
                          value={notes[complaint.id] ?? ""}
                          disabled={!canEdit || archived}
                          onChange={(event) => setNotes((current) => ({ ...current, [complaint.id]: event.target.value }))}
                        />
                      </label>
                      <Button type="submit" className="mt-2" disabled={!canEdit || archived || !(notes[complaint.id] ?? "").trim()}>
                        Save note
                      </Button>
                    </form>

                    {user?.role === "Administrator" && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => archiveCase(complaint.id, !archived)}
                      >
                        {archived ? "Restore case" : "Archive case"}
                      </Button>
                    )}
                  </section>
                </div>
              </details>
            </Card>
          );
        })}
        {filtered.length === 0 && <Card>No cases match your search.</Card>}
      </div>
    </div>
  );
}
