import { createFileRoute } from "@tanstack/react-router";
import { NavShell } from "~/components/nav-shell";

export const Route = createFileRoute("/more")({
  component: MorePage,
});

const ROWS = [
  { label: "Sales and reports", hint: "Not built yet in this prototype" },
  { label: "Count history", hint: "Not built yet in this prototype" },
  { label: "Suppliers", hint: "Not built yet in this prototype" },
  { label: "People and roles", hint: "Not built yet in this prototype" },
  { label: "Settings", hint: "Not built yet in this prototype" },
];

function MorePage() {
  return (
    <NavShell active="more">
      <main className="mx-auto flex min-h-screen max-w-sm flex-col gap-4 p-6">
        <header className="flex flex-col gap-1">
          <p className="text-eyebrow font-bold uppercase tracking-wide text-link">ADMIN</p>
          <h1 className="text-title font-extrabold text-ink">More</h1>
          <p className="text-sub text-muted">Reports, records, settings and people.</p>
        </header>

        <ul className="flex flex-col rounded-2xl border border-line">
          {ROWS.map((row) => (
            <li
              key={row.label}
              className="flex items-center justify-between gap-2 border-b border-line px-4 py-3.5 last:border-0"
            >
              <div>
                <p className="text-sub font-bold text-ink">{row.label}</p>
                <p className="text-hint text-muted">{row.hint}</p>
              </div>
            </li>
          ))}
        </ul>
      </main>
    </NavShell>
  );
}
