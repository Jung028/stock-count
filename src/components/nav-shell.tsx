import { Link } from "@tanstack/react-router";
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

export function NavShell({
  active,
  badges,
  children,
}: {
  active: NavKey;
  badges?: Partial<Record<NavKey, number>>;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-60 shrink-0 flex-col gap-1 border-r border-line p-6 md:flex">
        <div className="mb-5 flex flex-col gap-0.5">
          <p className="text-eyebrow font-bold uppercase tracking-wide text-link">Stock Count</p>
          <p className="text-[17px] font-extrabold text-ink">Voice Stock Count</p>
        </div>
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.key}
            to={item.to}
            className={`flex h-11 items-center gap-3 rounded-full px-3.5 text-sub font-semibold ${
              active === item.key ? "bg-soft text-ink" : "text-muted hover:bg-soft"
            }`}
          >
            {ICONS[item.key]}
            {item.label}
            <Badge count={badges?.[item.key] ?? 0} />
          </Link>
        ))}
      </aside>

      <div className="flex-1 pb-20 md:pb-0">{children}</div>

      <nav className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-5 border-t border-line bg-white md:hidden">
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.key}
            to={item.to}
            className={`relative flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold ${
              active === item.key ? "text-ink" : "text-muted"
            }`}
          >
            {ICONS[item.key]}
            {item.label}
            {(badges?.[item.key] ?? 0) > 0 && (
              <span className="absolute right-[22%] top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-ink px-1 text-[9px] font-bold text-white">
                {badges?.[item.key]}
              </span>
            )}
          </Link>
        ))}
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
