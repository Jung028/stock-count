import { useState } from "react";
import { Dialog } from "~/components/ui/dialog";
import { SearchField } from "~/components/ui/controls";
import { outlinedAction } from "~/components/ui-classes";

export interface PickableItem {
  id: number;
  name: string;
  unit: string;
  qty: number;
  otherNames: string[];
}

function words(text: string): string[] {
  return text.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter((word) => word.length > 1);
}

/** How alike two names are: whole words count 2, a shared start of 3+ letters counts 1.5. */
export function closeness(name: string, item: PickableItem): number {
  const wanted = words(name);
  let best = 0;
  for (const candidate of [item.name, ...item.otherNames]) {
    let score = 0;
    for (const a of wanted) {
      for (const b of words(candidate)) {
        if (a === b) score += 2;
        else if (a.length >= 3 && b.length >= 3 && (a.startsWith(b) || b.startsWith(a))) score += 1.5;
      }
    }
    best = Math.max(best, score);
  }
  return best;
}

/** "Pick from your items": closest matches first, or search everything. */
export function LinkPicker({ name, items, onPick, onClose }: { name: string; items: PickableItem[]; onPick: (item: PickableItem) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const wanted = query.trim().toLowerCase();
  const shown = wanted
    ? items.filter((item) => [item.name, ...item.otherNames].some((candidate) => candidate.toLowerCase().includes(wanted))).slice(0, 6)
    : name.trim()
      ? items.map((item) => [item, closeness(name, item)] as const).filter(([, score]) => score > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([item]) => item)
      : items.slice(0, 6);
  return (
    <Dialog
      title="Pick from your items"
      subtitle={name.trim() ? `Link “${name}” once. Next time it connects by itself.` : "Choose the item. Closest matches first."}
      onClose={onClose}
      footer={<button type="button" className={outlinedAction} onClick={onClose}>Close</button>}
    >
      <SearchField value={query} onChange={setQuery} placeholder="Search your items" />
      <div className="flex flex-col overflow-hidden rounded-2xl border border-edge">
        {shown.length === 0 && <p className="p-4 text-sub text-muted">No close match. Search all your items above.</p>}
        {shown.map((item) => (
          <button key={item.id} type="button" onClick={() => onPick(item)} className="flex flex-col border-b border-line px-4 py-3 text-left last:border-b-0 hover:bg-soft">
            <b className="text-ink">{item.name}</b>
            <span className="text-hint text-muted">
              {item.qty} {item.unit}
              {item.otherNames.length > 0 && ` · also called ${item.otherNames.join(", ")}`}
            </span>
          </button>
        ))}
      </div>
    </Dialog>
  );
}
