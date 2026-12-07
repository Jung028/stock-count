import { useState } from "react";
import { inputClass } from "~/components/ui/controls";
import { outlinedActionSmall } from "~/components/ui-classes";

/** Units offered everywhere a stock unit is picked; units already in use are added to these. */
export const BASE_UNITS = ["pack", "sleeve", "bottle", "can", "tin", "box", "bag", "carton", "each"];

const NEW = "__new__";

/** The common units, then any unit already in use, then the current value, each once. */
export function unitOptions(inUse: string[], current = ""): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const unit of [...BASE_UNITS, ...inUse, current]) {
    const clean = unit.trim();
    if (clean && !seen.has(clean.toLowerCase())) {
      seen.add(clean.toLowerCase());
      out.push(clean);
    }
  }
  return out;
}

/** A unit dropdown that ends in "+ New unit…", which opens a box to type one. */
export function UnitSelect({ value, onChange, inUse, label }: { value: string; onChange: (unit: string) => void; inUse: string[]; label: string }) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const options = unitOptions(inUse, value);

  function add() {
    const unit = draft.trim();
    if (unit) onChange(options.find((option) => option.toLowerCase() === unit.toLowerCase()) ?? unit);
    setDraft("");
    setAdding(false);
  }

  if (adding) {
    return (
      <div className="flex gap-2">
        <input
          className={inputClass}
          value={draft}
          aria-label={`New ${label.toLowerCase()}`}
          placeholder="e.g. tray"
          autoFocus
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") add();
            if (event.key === "Escape") {
              event.stopPropagation();
              setAdding(false);
            }
          }}
        />
        <button type="button" className={outlinedActionSmall} onClick={add} disabled={!draft.trim()}>
          Add
        </button>
      </div>
    );
  }

  return (
    <select
      className={inputClass}
      aria-label={label}
      value={value}
      onChange={(event) => {
        if (event.target.value === NEW) setAdding(true);
        else onChange(event.target.value);
      }}
    >
      {options.map((unit) => (
        <option key={unit} value={unit}>
          {unit}
        </option>
      ))}
      <option value={NEW}>+ New unit…</option>
    </select>
  );
}
