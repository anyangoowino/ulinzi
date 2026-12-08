import { useMemo, useState, type FormEvent } from "react";
import { Button, Card, Field, inputClass, PageTitle } from "../../components/ui";
import { useStore } from "../../store/CaseStore";

export default function Advocates() {
  const { advocates, complaints, canEdit, addAdvocate, deleteAdvocate } = useStore();
  const [name, setName] = useState("");
  const [firm, setFirm] = useState("");
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return advocates
      .filter((advocate) =>
        `${advocate.name} ${advocate.firm ?? ""}`.toLowerCase().includes(needle),
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [advocates, query]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const created = addAdvocate(name, firm);
    if (!created) {
      setMessage("Enter an advocate name before saving.");
      return;
    }

    const alreadyListed = advocates.some((advocate) => advocate.id === created.id);
    setMessage(alreadyListed ? "That advocate is already in the directory." : "Advocate added.");
    setName("");
    setFirm("");
  }

  function remove(id: string) {
    if (!window.confirm("Remove this advocate from the directory?")) return;
    setMessage(
      deleteAdvocate(id)
        ? "Advocate removed."
        : "This advocate is linked to a complaint and cannot be removed.",
    );
  }

  return (
    <div className="py-2">
      <PageTitle eyebrow="Staff workspace" title="Advocates">
        Directory entries are matched to complaints. Entries linked to a case are protected from removal.
      </PageTitle>

      {canEdit && (
        <Card className="mb-5">
          <h2 className="text-xl">Add advocate</h2>
          <form onSubmit={submit} className="mt-3 grid gap-3 sm:grid-cols-2 sm:items-end">
            <Field label="Full name">
              <input className={inputClass} value={name} onChange={(event) => setName(event.target.value)} />
            </Field>
            <Field label="Law firm (optional)">
              <input className={inputClass} value={firm} onChange={(event) => setFirm(event.target.value)} />
            </Field>
            <Button type="submit" className="sm:col-span-2 sm:justify-self-start">Add to directory</Button>
          </form>
          {message && <p role="status" className="mt-3 text-sm text-muted">{message}</p>}
        </Card>
      )}

      <Card>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl">Directory</h2>
            <p className="mt-1 text-sm text-muted">{advocates.length} advocate{advocates.length === 1 ? "" : "s"}</p>
          </div>
          <label className="text-sm font-semibold text-ink">
            Search
            <input className="mt-1 block min-h-11 rounded-lg border border-ink/25 bg-white px-3 py-2" value={query} onChange={(event) => setQuery(event.target.value)} />
          </label>
        </div>
        <ul className="mt-4 divide-y divide-line">
          {filtered.map((advocate) => {
            const linkedCount = complaints.filter((complaint) => complaint.advocateId === advocate.id).length;
            return (
              <li key={advocate.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div>
                  <p className="font-semibold text-ink">{advocate.name}</p>
                  <p className="text-sm text-muted">{advocate.firm || "No firm recorded"} · {linkedCount} linked case{linkedCount === 1 ? "" : "s"}</p>
                </div>
                {canEdit && linkedCount === 0 && (
                  <Button type="button" variant="outline" onClick={() => remove(advocate.id)}>Remove</Button>
                )}
              </li>
            );
          })}
          {filtered.length === 0 && <li className="py-5 text-sm text-muted">No advocates match your search.</li>}
        </ul>
      </Card>
    </div>
  );
}
