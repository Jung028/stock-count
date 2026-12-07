import { Link, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { NavBadgeCounts } from "~/components/nav-badge-counts";
import { Icon } from "~/components/ui/icons";

export { Pill as StatusPill } from "~/components/ui/controls";

const NAV_ITEMS = [
  { key: "home", to: "/", label: "Home" },
  { key: "stock", to: "/stock", label: "Stock" },
  { key: "menu", to: "/menu", label: "Menu" },
  { key: "orders", to: "/orders", label: "Orders" },
  { key: "more", to: "/more", label: "More" },
] as const;

export type NavKey = (typeof NAV_ITEMS)[number]["key"];

function Badge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-ink px-1 text-[12px] font-bold text-white">{count}</span>
  );
}

function useNavBadges(): Partial<Record<NavKey, number>> {
  const counts = useRouterState({
    select: (state) => state.matches.find((match) => match.routeId === "__root__")?.loaderData as NavBadgeCounts | null | undefined,
  });
  return counts ?? {};
}

export function NavShell({ active, children }: { active?: NavKey; children: ReactNode }) {
  const badges = useNavBadges();
  return (
    <div className="flex min-h-screen bg-white">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col gap-1.5 border-r border-line px-4 pb-7 pt-9 md:flex">
        <div className="px-3.5 pb-5">
          <p className="text-eyebrow font-bold uppercase tracking-[0.12em] text-link">Stock Count</p>
          <p className="text-[22px] font-extrabold leading-[1.1] text-ink">Voice Stock Count</p>
        </div>
        {NAV_ITEMS.map((item) => {
          const isActive = active === item.key;
          return (
            <Link
              key={item.key}
              to={item.to}
              aria-current={isActive ? "page" : undefined}
              className={`flex h-11 items-center gap-3 rounded-full px-3.5 text-[17px] transition-colors duration-150 active:scale-[0.98] ${
                isActive ? "bg-soft font-bold text-ink" : "font-semibold text-muted hover:bg-soft hover:text-ink"
              }`}
            >
              <Icon name={item.key} />
              {item.label}
              <Badge count={badges[item.key] ?? 0} />
            </Link>
          );
        })}
      </aside>

      <div className="min-w-0 flex-1 animate-page-in pb-28 md:pb-0">{children}</div>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-white/95 px-1 pb-[calc(10px+env(safe-area-inset-bottom))] pt-1.5 backdrop-blur-md md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = active === item.key;
          const count = badges[item.key] ?? 0;
          return (
            <Link
              key={item.key}
              to={item.to}
              aria-current={isActive ? "page" : undefined}
              className={`relative flex min-h-[52px] flex-col items-center justify-center gap-1 text-[12px] transition-colors duration-150 active:scale-95 ${
                isActive ? "font-bold text-ink" : "font-semibold text-muted"
              }`}
            >
              <span className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-200 ${isActive ? "bg-soft" : ""}`}>
                <Icon name={item.key} size={22} />
              </span>
              {item.label}
              {count > 0 && (
                <span className="absolute right-[18%] top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-ink px-1 text-[10px] font-bold text-white">
                  {count}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

export function PageBody({ children, narrow }: { children: ReactNode; narrow?: boolean }) {
  return (
    <main className={`flex w-full flex-col gap-[22px] px-5 pb-14 pt-6 md:px-12 md:pt-9 ${narrow ? "max-w-[656px]" : "max-w-[1100px]"}`}>
      {children}
    </main>
  );
}
