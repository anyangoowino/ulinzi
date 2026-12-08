import { useState } from "react";
import { Badge, Button, Card, PageTitle } from "../../components/ui";
import { staffAccounts } from "../../data/staff";
import { useStore } from "../../store/CaseStore";

export default function Administration() {
  const { user, complaints, advocates, resetDemo } = useStore();
  const [message, setMessage] = useState("");
  const isAdmin = user?.role === "Administrator";

  function reset() {
    if (!window.confirm("Reset all demo complaints and advocates to the original sample data? Your signed-in session will remain active.")) return;
    resetDemo();
    setMessage("Demo data has been reset.");
  }

  return (
    <div className="py-2">
      <PageTitle eyebrow="Staff workspace" title="Administration">
        Demo environment settings and access overview.
      </PageTitle>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="text-xl">Data overview</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between gap-4 border-b border-line pb-3">
              <dt className="text-muted">Complaints</dt><dd className="font-semibold text-ink">{complaints.length}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-line pb-3">
              <dt className="text-muted">Archived cases</dt><dd className="font-semibold text-ink">{complaints.filter((complaint) => complaint.archivedAt).length}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Advocates</dt><dd className="font-semibold text-ink">{advocates.length}</dd>
            </div>
          </dl>
          <p className="mt-4 rounded-lg bg-warn-tint p-3 text-sm text-warn">
            This prototype stores data in this browser only. It is not a production case-management system.
          </p>
        </Card>

        <Card>
          <h2 className="text-xl">Signed-in account</h2>
          <p className="mt-3 font-semibold text-ink">{user?.name}</p>
          <p className="text-sm text-muted">{user?.role}</p>
          <div className="mt-4">
            {isAdmin ? <Badge tone="accent">Administrator access</Badge> : <Badge tone="neutral">Read-only settings</Badge>}
          </div>
          {isAdmin ? (
            <div className="mt-6 border-t border-line pt-4">
              <h3 className="text-base">Reset sample data</h3>
              <p className="mt-1 text-sm text-muted">
                Restores the original fictional complaints and advocates. Case history and local changes are replaced.
              </p>
              <Button type="button" variant="outline" className="mt-3" onClick={reset}>Reset demo data</Button>
              {message && <p role="status" className="mt-3 text-sm font-semibold text-burgundy">{message}</p>}
            </div>
          ) : (
            <p className="mt-5 text-sm text-muted">Only an administrator can reset the demo data.</p>
          )}
        </Card>
      </div>

      <Card className="mt-5">
        <h2 className="text-xl">Demo staff accounts</h2>
        <p className="mt-1 text-sm text-muted">Fictional local accounts for testing role-based access.</p>
        <ul className="mt-4 divide-y divide-line">
          {staffAccounts.map((account) => (
            <li key={account.email} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <span className="font-semibold text-ink">{account.email}</span>
              <span className="text-muted">{account.name}</span>
              <Badge>{account.role}</Badge>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-muted">Demo credentials are intentionally not repeated here; use the evaluator access details on the sign-in page.</p>
      </Card>
    </div>
  );
}
