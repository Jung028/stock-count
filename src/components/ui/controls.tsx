import type { ReactNode } from "react";
import { Icon, type IconName } from "~/components/ui/icons";
import { pressable } from "~/components/ui-classes";

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
  back,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  back?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-1">
        {back}
        <p className="text-eyebrow font-bold uppercase tracking-[0.12em] text-link">{eyebrow}</p>
        <h1 className="text-title font-extrabold leading-[1.05] text-ink">{title}</h1>
        {subtitle && <p className="mt-1 text-sub text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2.5">{actions}</div>}
    </div>
  );
}

export type PillTone = "ok" | "warn" | "bad" | "neutral";

const PILL_TONES: Record<PillTone, string> = {
  ok: "bg-ok-bg text-ok-text",
  warn: "bg-warn-bg text-warn-text",
  bad: "bg-bad-bg text-bad-text",
  neutral: "bg-soft text-muted",
};

export function Pill({ tone, children }: { tone: PillTone; children: ReactNode }) {
  return (
    <span className={`inline-flex w-fit items-center whitespace-nowrap rounded-full px-2.5 py-[3px] text-[12px] font-bold uppercase tracking-[0.04em] ${PILL_TONES[tone]}`}>
      {children}
    </span>
  );
}

export function Chip({
  on,
  onClick,
  children,
  ariaPressed = true,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
  ariaPressed?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={ariaPressed ? on : undefined}
      className={`inline-flex h-11 items-center justify-center gap-2 rounded-full border px-4 text-[15px] font-bold ${pressable} ${
        on ? "border-ink bg-ink text-white hover:bg-ink/85" : "border-edge bg-white text-ink hover:bg-soft"
      }`}
    >
      {children}
    </button>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-1 rounded-full border border-edge bg-white p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={`min-h-11 flex-1 rounded-full px-4 text-[15px] font-bold transition-colors duration-150 ${
            option.value === value ? "bg-ink text-white" : "text-ink hover:bg-soft"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Stepper({
  value,
  onChange,
  min = 0,
  label,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  label: string;
}) {
  const roundButton = `grid h-11 w-11 shrink-0 place-items-center rounded-full border border-edge bg-white hover:bg-soft ${pressable}`;
  return (
    <div className="flex items-center gap-2.5">
      <button type="button" className={roundButton} aria-label={`Less ${label}`} onClick={() => onChange(Math.max(min, value - 1))}>
        <Icon name="minus" size={18} />
      </button>
      <input
        type="number"
        inputMode="decimal"
        min={min}
        value={Number.isFinite(value) ? value : ""}
        onChange={(event) => onChange(Math.max(min, Number(event.target.value) || 0))}
        aria-label={`Quantity for ${label}`}
        className="h-11 w-[84px] rounded-xl border border-edge px-1.5 text-center text-[18px] font-bold"
      />
      <button type="button" className={roundButton} aria-label={`More ${label}`} onClick={() => onChange(value + 1)}>
        <Icon name="plus" size={18} />
      </button>
    </div>
  );
}

export function SearchField({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <label className="flex h-12 min-w-[240px] items-center gap-2 rounded-xl border border-edge bg-white px-3.5 text-muted focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-link">
      <Icon name="search" size={18} />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-full bg-transparent text-[17px] text-ink outline-none focus-visible:outline-none"
      />
    </label>
  );
}

export function StatCard({ label, value, note, tone }: { label: string; value: ReactNode; note?: string; tone?: "ok" | "bad" }) {
  return (
    <div className="flex flex-col rounded-2xl border border-edge bg-white px-[18px] py-3.5">
      <p className="text-hint text-muted">{label}</p>
      <p className={`mt-1.5 text-[32px] font-extrabold leading-none ${tone === "ok" ? "text-ok-text" : tone === "bad" ? "text-bad-text" : "text-ink"}`}>
        {value}
      </p>
      {note && <p className="mt-1.5 text-hint text-muted">{note}</p>}
    </div>
  );
}

export function IconTile({ name, size = 36 }: { name: IconName; size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-xl bg-soft text-ink" style={{ width: size, height: size }}>
      <Icon name={name} size={18} />
    </span>
  );
}

export function ListRow({ icon, title, subtitle, right }: { icon?: IconName; title: ReactNode; subtitle?: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-center gap-3 border-b border-line px-4 py-3.5 last:border-b-0">
      {icon && <IconTile name={icon} />}
      <div className="min-w-0 flex-1">
        <p className="font-bold text-ink">{title}</p>
        {subtitle && <p className="text-hint text-muted">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

export function Field({ label, children, note }: { label: string; children: ReactNode; note?: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5 text-hint font-bold text-muted">
      {label}
      {children}
      {note && <span className="text-hint font-medium text-muted">{note}</span>}
    </label>
  );
}

export const inputClass = "h-12 w-full min-w-0 rounded-xl border border-edge bg-white px-3.5 text-[17px] font-medium text-ink";
