import { Card, PageTitle } from "../components/ui";

/** Shown for sections that are not available yet. */
export default function Stub({ title }: { title: string }) {
  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <PageTitle title={title}>This section is being prepared.</PageTitle>
      <Card>Nothing to show here yet.</Card>
    </div>
  );
}
