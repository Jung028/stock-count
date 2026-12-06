import { Link, useRouterState } from "@tanstack/react-router";
import type { NavBadgeCounts } from "~/components/nav-badge-counts";
import type { ReactNode, SVGProps } from "react";

function Icon({ children, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={20}
      height={20}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

const ICONS = {
  home: (
    <Icon>
      <path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
    </Icon>
  ),
  stock: (
    <Icon>
      <path d="M21 8l-9-5-9 5 9 5 9-5z" />
      <path d="M3 8v8l9 5 9-5V8M12 13v8" />
    </Icon>
  ),
  menu: (
    <Icon>
      <path d="M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" />
      <path d="M17 10h2a2 2 0 0 1 0 4h-2M7 2v3M11 2v3" />
    </Icon>
  ),
  orders: (
    <Icon>
      <path d="M5 9l2 11h10l2-11M3 9h18M9 9l3-6 3 6" />
    </Icon>
  ),
  more: (
    <Icon>
      <circle cx="5" cy="12" r="1" />
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
    </Icon>
  ),
} as const;

export type NavKey = keyof typeof ICONS;

const NAV_ITEMS: { key: NavKey; to: string; label: string }[] = [
  { key: "home", to: "/", label: "Home" },
  { key: "stock", to: "/low-stock", label: "Stock" },
  { key: "menu", to: "/menu", label: "Menu" },
  { key: "orders", to: "/orders", label: "Orders" },
  { key: "more", to: "/more", label: "More" },
];

function Badge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1 text-[11px] font-bold text-white">
      {count}
    </span>
  );
}

function useNavBadges(): Partial<Record<NavKey, number>> {
  const counts = useRouterState({
    select: (state) => state.matches.find((match) => match.routeId === "__root__")?.loaderData as
      | NavBadgeCounts
      | null
      | undefined,
  });
  return counts ?? {};
}

export function NavShell({ active, children }: { active?: NavKey; children: ReactNode }) {
  const badges = useNavBadges();
  return (
    <div className="flex min-h-screen bg-white">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col gap-1 border-r border-line p-6 md:flex">
        <div className="mb-5 flex flex-col gap-0.5">
          <p className="text-eyebrow font-bold uppercase tracking-wide text-link">Stock Count</p>
          <p className="text-[17px] font-extrabold text-ink">Voice Stock Count</p>
        </div>
        {NAV_ITEMS.map((item) => {
          const isActive = active === item.key;
          return (
            <Link
              key={item.key}
              to={item.to}
              aria-current={isActive ? "page" : undefined}
              className={`flex h-11 items-center gap-3 rounded-full px-3.5 text-sub font-semibold transition-colors duration-150 active:scale-[0.98] ${
                isActive ? "bg-soft text-ink" : "text-muted hover:bg-soft hover:text-ink"
              }`}
            >
              {ICONS[item.key]}
              {item.label}
              <Badge count={badges[item.key] ?? 0} />
            </Link>
          );
        })}
      </aside>

      <div className="min-w-0 flex-1 animate-page-in pb-24 md:pb-0">
        {children}
      </div>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-5 border-t border-line bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = active === item.key;
          const count = badges[item.key] ?? 0;
          return (
            <Link
              key={item.key}
              to={item.to}
              aria-current={isActive ? "page" : undefined}
              className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors duration-150 active:scale-95 ${
                isActive ? "text-ink" : "text-muted"
              }`}
            >
              <span
                className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-200 ${
                  isActive ? "bg-soft" : ""
                }`}
              >
                {ICONS[item.key]}
              </span>
              {item.label}
              {count > 0 && (
                <span className="absolute right-[18%] top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-ink px-1 text-[9px] font-bold text-white">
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

export function StatusPill({ tone, children }: { tone: "ok" | "warn" | "bad"; children: ReactNode }) {
  const toneClass = {
    ok: "bg-ok-bg text-ok-text",
    warn: "bg-warn-bg text-warn-text",
    bad: "bg-bad-bg text-bad-text",
  }[tone];
  return (
    <span className={`inline-flex h-[22px] items-center whitespace-nowrap rounded-md px-2 text-[11px] font-bold uppercase tracking-wide ${toneClass}`}>
      {children}
    </span>
  );
}
