import { Link } from "react-router-dom";
import { Badge, Card, ClockBadge, PageTitle, Stat, StatusBadge } from "../../components/ui";
import { readClock } from "../../lib/caseClock";
import { shortDate } from "../../lib/format";
import { useStore } from "../../store/CaseStore";

export default function Dashboard() {
  const { complaints } = useStore();
  const activeCases = complaints.filter((complaint) => !complaint.archivedAt);
  const unassigned = activeCases.filter((complaint) => !complaint.owner);
  const awaitingInformation = activeCases.filter(
    (complaint) => complaint.status === "Awaiting information",
  );
  const overdue = activeCases.filter(
    (complaint) => readClock(complaint.clock).health === "overdue",
  );
  const pendingAi = activeCases.filter(
    (complaint) => complaint.ai?.status === "pending",
  );
  const recent = [...activeCases]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5);

  return (
    <div className="py-2">
      <PageTitle eyebrow="Staff workspace" title="Dashboard">
        A snapshot of active complaints and work that may need attention.
      </PageTitle>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Active cases" value={activeCases.length} note="Not archived" />
        <Stat label="Unassigned" value={unassigned.length} note="Waiting for an officer" />
        <Stat label="Overdue clocks" value={overdue.length} note="Past the target date" />
        <Stat label="AI reviews" value={pendingAi.length} note="Human review required" />
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl">Recent complaints</h2>
              <p className="mt-1 text-sm text-muted">Latest active submissions</p>
            </div>
            <Link to="/staff/cases" className="text-sm font-semibold text-gold-ink underline">
              Open case queue
            </Link>
          </div>

          {recent.length ? (
            <ul className="mt-4 divide-y divide-line">
              {recent.map((complaint) => (
                <li key={complaint.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <Link to="/staff/cases" className="font-semibold text-ink hover:underline">
                      {complaint.title}
                    </Link>
                    <p className="mt-1 text-xs text-muted">
                      {complaint.reference} · {shortDate(complaint.createdAt)}
                    </p>
                  </div>
                  <StatusBadge status={complaint.status} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-muted">No active complaints.</p>
          )}
        </Card>

        <div className="space-y-5">
          <Card>
            <h2 className="text-xl">Needs attention</h2>
            <div className="mt-4 flex flex-wrap gap-2">
              <Badge tone={unassigned.length ? "warn" : "neutral"}>
                {unassigned.length} unassigned
              </Badge>
              <Badge tone={awaitingInformation.length ? "warn" : "neutral"}>
                {awaitingInformation.length} awaiting information
              </Badge>
              <Badge tone={overdue.length ? "bad" : "neutral"}>
                {overdue.length} overdue
              </Badge>
            </div>
            <Link to="/staff/clocks" className="mt-4 inline-block text-sm font-semibold text-gold-ink underline">
              Review case clocks
            </Link>
          </Card>

          <Card>
            <h2 className="text-xl">Upcoming clock deadlines</h2>
            {activeCases
              .filter((complaint) => {
                const health = readClock(complaint.clock).health;
                return health === "due-soon" || health === "overdue";
              })
              .slice(0, 4)
              .map((complaint) => (
                <div key={complaint.id} className="flex items-center justify-between gap-3 border-b border-line py-3 last:border-0">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{complaint.reference}</p>
                    <p className="truncate text-xs text-muted">{complaint.title}</p>
                  </div>
                  <ClockBadge clock={complaint.clock} />
                </div>
              ))}
            {activeCases.every((complaint) => {
              const health = readClock(complaint.clock).health;
              return health !== "due-soon" && health !== "overdue";
            }) && <p className="mt-3 text-sm text-muted">No deadlines need attention.</p>}
          </Card>
        </div>
      </div>
    </div>
  );
}
