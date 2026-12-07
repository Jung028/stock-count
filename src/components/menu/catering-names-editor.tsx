import { useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { Icon } from "~/components/ui/icons";
import { useToast } from "~/components/ui/toast";
import { outlinedActionSmall } from "~/components/ui-classes";
import { linkCateringNameServerFn, unlinkCateringNameServerFn } from "~/server/menu";
import type { CatalogItem } from "~/features/menu/domain/catalog";

/** Menu item › Catering names: what catering platforms call this item, so their orders match it. */
export function CateringNamesEditor({ item }: { item: CatalogItem }) {
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    try {
      await action();
      await router.invalidate();
      toast(done);
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  function add() {
    const typed = name.trim();
    if (!typed) return;
    setName("");
    void run(() => linkCateringNameServerFn({ data: { menuItemId: item.id, name: typed } }), `${typed} linked`);
  }

  return (
    <div data-catering-names>
      <div className="mb-1.5 text-[12px] font-bold uppercase tracking-[0.14em] text-muted">Catering names</div>
      <div className="flex flex-col gap-2.5 rounded-2xl border border-line p-4">
        <p className="text-[14px] text-muted">Other names catering orders use for this item. Orders with these names count as this item.</p>
        {item.aliases.map((alias) => (
          <div key={alias} className="flex items-center justify-between gap-2 rounded-xl bg-soft px-3 py-2">
            <span className="min-w-0 font-semibold">{alias}</span>
            <button
              type="button"
              aria-label={`Unlink ${alias}`}
              disabled={busy}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-white"
              onClick={() => void run(() => unlinkCateringNameServerFn({ data: { menuItemId: item.id, name: alias } }), `${alias} unlinked`)}
            >
              <Icon name="x" size={16} />
            </button>
          </div>
        ))}
        <div className="flex items-center gap-2">
          <input
            aria-label="Catering name"
            className="h-11 min-w-0 flex-1 rounded-xl border border-edge bg-white px-3 text-[16px]"
            placeholder="Add a catering name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && add()}
          />
          <button type="button" className={outlinedActionSmall} disabled={busy || !name.trim()} onClick={add}>
            <Icon name="plus" size={14} />
            Add name
          </button>
        </div>
      </div>
    </div>
  );
}
