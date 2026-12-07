import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { NavShell, PageBody } from "~/components/nav-shell";
import { IconTile, PageHeader, Pill, SearchField, Segmented, StatCard } from "~/components/ui/controls";
import { Dialog } from "~/components/ui/dialog";
import { Icon } from "~/components/ui/icons";
import { useToast } from "~/components/ui/toast";
import { mainActionSmall, outlinedAction, outlinedActionSmall } from "~/components/ui-classes";
import { useOpenFlow } from "~/components/flows/flow-host";
import { TextButton } from "~/components/flows/parts";
import { addCategoryServerFn, deleteMenuItemServerFn, menuDataServerFn } from "~/server/menu";
import { formatMl } from "~/features/menu/domain/units";
import type { CatalogItem } from "~/features/menu/domain/catalog";
import { ExtrasEditor } from "~/components/menu/extras-editor";
import { CateringNamesEditor } from "~/components/menu/catering-names-editor";

export const Route = createFileRoute("/menu")({
  component: MenuPage,
  validateSearch: (search: Record<string, unknown>): { item?: number } => (Number(search.item) > 0 ? { item: Number(search.item) } : {}),
  loader: () => menuDataServerFn(),
});

type MenuData = Awaited<ReturnType<typeof menuDataServerFn>>;

function ingredientText(line: CatalogItem["ingredients"][number]): string {
  return `${line.name} ${+line.amount.toFixed(2)} ${line.measure === "unit" ? line.unit : line.measure}`;
}

function MenuPage() {
  const data = Route.useLoaderData() as MenuData;
  const router = useRouter();
  const toast = useToast();
  const openFlow = useOpenFlow();
  const categories = data.categories;
  const [tab, setTab] = useState<string>(categories[0] ?? "All");
  const [query, setQuery] = useState("");
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategory, setNewCategory] = useState("");
  const [selected, setSelected] = useState<number[] | null>(null);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [open, setOpenState] = useState<number | null>(null);
  // Opened after the first render: the dialog needs the browser, so it can't be part of the server render.
  useEffect(() => {
    if (search.item !== undefined) setOpenState(search.item);
  }, [search.item]);
  function setOpen(id: number | null) {
    setOpenState(id);
    if (id === null && search.item !== undefined) void navigate({ search: {}, replace: true });
  }

  const activeTab = tab === "All" || categories.includes(tab) ? tab : "All";
  const shown = data.catalog.filter((item) => (activeTab === "All" || item.category === activeTab) && item.name.toLowerCase().includes(query.toLowerCase()));
  const sold = data.catalog.reduce((sum, item) => sum + item.soldLastWeek, 0);
  const total = data.catalog.length;
  const openItem = data.catalog.find((item) => item.id === open) ?? null;

  async function saveCategory() {
    const name = newCategory.trim();
    if (name) {
      await addCategoryServerFn({ data: name });
      await router.invalidate();
      setTab(categories.find((category) => category.toLowerCase() === name.toLowerCase()) ?? name);
    }
    setAddingCategory(false);
    setNewCategory("");
  }

  function toggle(id: number) {
    setSelected((before) => (before === null ? null : before.includes(id) ? before.filter((entry) => entry !== id) : [...before, id]));
  }

  async function remove(item: CatalogItem) {
    const deleted = await deleteMenuItemServerFn({ data: item.id });
    if (!deleted) {
      toast(`${item.name} has sales, so it is kept.`);
      return;
    }
    setOpen(null);
    await router.invalidate();
    toast(`${item.name} deleted`);
  }

  return (
    <NavShell active="menu">
      <PageBody>
        <PageHeader
          eyebrow="Recipes"
          title="Menu"
          subtitle="Every drink and what goes in it."
          actions={
            <>
              <button type="button" className={outlinedAction} onClick={() => openFlow("import")}>
                <Icon name="up" size={18} />
                Import menu
              </button>
              <button type="button" className={outlinedAction} onClick={() => openFlow("menu-add")}>
                <Icon name="plus" size={18} />
                Add item
              </button>
              <button type="button" className={mainActionSmall} onClick={() => openFlow("sale")}>
                <Icon name="plus" size={18} />
                Log sale
              </button>
            </>
          }
        />

        <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3.5">
          <StatCard label="Recipes ready" value={`${total} / ${total}`} note={total ? "All can be tracked" : "No recipes yet"} tone="ok" />
          <StatCard label="Sold last week" value={sold} note={total ? "last week" : "No sales yet"} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Segmented label="Category" value={activeTab} onChange={setTab} options={[...categories, "All"].map((category) => ({ value: category, label: category }))} />
            {addingCategory ? (
              <>
                <input
                  className="h-11 w-40 rounded-xl border border-edge px-3"
                  placeholder="New category"
                  aria-label="New category"
                  autoFocus
                  value={newCategory}
                  onChange={(event) => setNewCategory(event.target.value)}
                  onKeyDown={(event) => event.key === "Enter" && saveCategory()}
                />
                <button type="button" className={mainActionSmall} onClick={saveCategory}>Add</button>
                <button type="button" className={outlinedActionSmall} onClick={() => setAddingCategory(false)}>Cancel</button>
              </>
            ) : (
              <button type="button" className={outlinedActionSmall} aria-label="Add category" onClick={() => setAddingCategory(true)}>
                <Icon name="plus" size={14} />
                Category
              </button>
            )}
            <button type="button" className={outlinedActionSmall} onClick={() => setSelected(selected ? null : [])}>
              {selected ? "Done selecting" : "Select"}
            </button>
          </div>
          <SearchField value={query} onChange={setQuery} placeholder="Search drinks" />
        </div>

        <div className="overflow-hidden rounded-2xl border border-line bg-white">
          <div className="hidden h-11 grid-cols-[2.4fr_1.2fr_1fr_1.3fr_24px] items-center gap-4 border-b border-line px-5 text-[11px] font-bold uppercase tracking-[0.08em] text-muted md:grid">
            <span>Drink</span>
            <span>Category</span>
            <span>Sales</span>
            <span>Status</span>
            <span />
          </div>
          {shown.length === 0 && <p className="p-5 text-muted">{total ? "No drinks match." : "No menu yet. Tap Import menu or Add item."}</p>}
          {shown.map((item) => {
            const isSelected = selected?.includes(item.id) ?? false;
            return (
              <button
                key={item.id}
                type="button"
                data-menu-row={item.name}
                aria-pressed={selected ? isSelected : undefined}
                onClick={() => (selected ? toggle(item.id) : setOpen(item.id))}
                className="grid h-[60px] w-full grid-cols-[1fr_auto_20px] items-center gap-4 border-b border-line px-5 text-left text-[16px] last:border-b-0 hover:bg-soft md:grid-cols-[2.4fr_1.2fr_1fr_1.3fr_24px]"
              >
                <span className="flex min-w-0 items-center gap-3 font-semibold">
                  {selected && (
                    <span aria-hidden className={`grid h-[22px] w-[22px] shrink-0 place-items-center rounded-[7px] border-2 border-ink ${isSelected ? "bg-ink text-white" : "bg-white"}`}>
                      {isSelected && <Icon name="check" size={14} />}
                    </span>
                  )}
                  <IconTile name="menu" size={36} />
                  <span className="truncate">{item.name}</span>
                </span>
                <span className="hidden text-muted md:block">{item.category ?? ""}</span>
                <span className="hidden md:block">
                  {item.soldLastWeek} <span className="text-muted">last wk</span>
                </span>
                <Pill tone="ok">Recipe ready</Pill>
                <span className="text-muted">{!selected && <Icon name="chev" size={18} />}</span>
              </button>
            );
          })}
        </div>
        {selected && (
          <div className="sticky bottom-[78px] mt-3 flex items-center justify-between gap-3 rounded-[18px] border border-line bg-white px-3 py-2.5 shadow-[0_8px_24px_rgba(10,10,10,0.12)] md:bottom-4">
            <button type="button" className={outlinedActionSmall} onClick={() => setSelected(selected.length === shown.length && shown.length ? [] : shown.map((item) => item.id))}>
              {selected.length === shown.length && shown.length ? "Clear all" : "Select all"}
            </button>
            <span className="text-muted">{selected.length} selected</span>
            <button
              type="button"
              className={mainActionSmall}
              disabled={selected.length === 0}
              onClick={() => {
                openFlow({ key: "import", editIds: selected });
                setSelected(null);
              }}
            >
              <Icon name="edit" size={16} />
              Edit {selected.length > 1 ? `${selected.length} recipes` : "recipe"}
            </button>
          </div>
        )}
      </PageBody>
      {openItem && (
        <Dialog
          title={openItem.name}
          subtitle={<Pill tone="ok">Recipe ready</Pill>}
          onClose={() => setOpen(null)}
          footer={
            <>
              <TextButton danger onClick={() => remove(openItem)}>Delete</TextButton>
              <button type="button" className={outlinedAction} onClick={() => toast("History opens here")}>History</button>
              <button
                type="button"
                className={mainActionSmall}
                onClick={() => {
                  setOpen(null);
                  openFlow({ key: "import", editIds: [openItem.id] });
                }}
              >
                <Icon name="edit" size={16} />
                Edit recipe
              </button>
            </>
          }
        >
          <StatCard label="Sold last week" value={openItem.soldLastWeek} />
          {openItem.yieldMl !== null && (
            <div>
              <div className="mb-1.5 text-[12px] font-bold uppercase tracking-[0.14em] text-muted">Sizes</div>
              <div className="rounded-2xl border border-line p-5">
                Recipe makes {formatMl(openItem.yieldMl)}
                {openItem.sizes.filter((size) => size.ml !== null).map((size) => (
                  <span key={size.id}>
                    <br />
                    {size.label} · {size.ml} ml
                  </span>
                ))}
              </div>
            </div>
          )}
          <div>
            <div className="mb-1.5 text-[12px] font-bold uppercase tracking-[0.14em] text-muted">Ingredients{openItem.yieldMl !== null ? ` (for ${formatMl(openItem.yieldMl)})` : ""}</div>
            <div className="rounded-2xl border border-line p-5">
              {openItem.ingredients.length === 0 ? (
                <span className="text-muted">No ingredients yet.</span>
              ) : (
                openItem.ingredients.map((line, index) => (
                  <span key={index}>
                    {index > 0 && <br />}
                    {ingredientText(line)}
                  </span>
                ))
              )}
            </div>
          </div>
          <ExtrasEditor key={openItem.id} item={openItem} stock={data.stock} />
          <CateringNamesEditor key={`names-${openItem.id}`} item={openItem} />
        </Dialog>
      )}
    </NavShell>
  );
}
