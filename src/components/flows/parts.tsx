import type { ReactNode } from "react";
import { Icon, type IconName } from "~/components/ui/icons";
import { pressable } from "~/components/ui-classes";

/** Round 44px icon button (the prototype's ".x"). */
export function RoundButton({ icon, label, onClick, size = 18 }: { icon: IconName; label: string; onClick: () => void; size?: number }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border border-edge bg-white hover:bg-soft ${pressable}`}>
      <Icon name={icon} size={size} />
    </button>
  );
}

/** Text button in the link colour (the prototype's ".lnk"). */
export function TextButton({ children, onClick, danger, label }: { children: ReactNode; onClick: () => void; danger?: boolean; label?: string }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className={`inline-flex min-h-10 items-center gap-1.5 text-[14px] font-bold hover:underline ${danger ? "text-bad-text" : "text-link"}`}>
      {children}
    </button>
  );
}

export function ProgressBar({ done, total }: { done: number; total: number }) {
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  return (
    <div className="flex items-center gap-2.5">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
        <i className="block h-full bg-ink transition-[width]" style={{ width: `${percent}%` }} />
      </div>
      <span className="text-hint font-bold text-muted">
        {done} of {total} ready
      </span>
    </div>
  );
}

/** Indeterminate "reading" bar. */
export function ReadingBar() {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-sky-soft">
      <i className="block h-full w-2/5 animate-[slide_1s_infinite] rounded-full bg-ink motion-reduce:w-full motion-reduce:animate-none" />
    </div>
  );
}

export function MicButton({ on, icon = "mic", label, onClick }: { on: boolean; icon?: IconName; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={on}
      onClick={onClick}
      className={`mx-auto my-2 grid h-24 w-24 place-items-center rounded-full bg-sky text-ink shadow-[0_0_0_10px_var(--color-sky-soft)] ${on ? "animate-[mic-pulse_1.4s_infinite] motion-reduce:animate-none" : ""}`}
    >
      <Icon name={icon} size={40} />
    </button>
  );
}

/** Dashed drop area that opens the file picker. */
export function DropZone({ title, hint, accept, onFile }: { title: string; hint: string; accept: string; onFile: (file: File) => void }) {
  return (
    <label
      className="flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border-2 border-dashed border-line px-5 py-8 text-center hover:bg-soft"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        const file = event.dataTransfer.files[0];
        if (file) onFile(file);
      }}
    >
      <span className="grid h-14 w-14 place-items-center rounded-full bg-sky-soft">
        <Icon name="up" size={26} />
      </span>
      <b className="text-[16px] text-ink">{title}</b>
      <span className="text-muted">{hint}</span>
      <input type="file" accept={accept} hidden onChange={(event) => event.target.files?.[0] && onFile(event.target.files[0])} />
    </label>
  );
}

/** "Take photo" button that opens the camera on phones. */
export function PhotoButton({ children, onFile, className }: { children: ReactNode; onFile: (file: File) => void; className: string }) {
  return (
    <label className={`${className} cursor-pointer`}>
      {children}
      <input type="file" accept="image/*" capture="environment" hidden onChange={(event) => event.target.files?.[0] && onFile(event.target.files[0])} />
    </label>
  );
}

/** A card-sized choice with a round icon (the count method picker). */
export function ChoiceCard({ icon, title, hint, onClick }: { icon: IconName; title: string; hint: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`flex items-center gap-3.5 rounded-2xl border border-line bg-white p-5 text-left hover:bg-soft ${pressable}`}>
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-sky-soft">
        <Icon name={icon} size={22} />
      </span>
      <span>
        <b className="block text-[16px] text-ink">{title}</b>
        <span className="text-muted">{hint}</span>
      </span>
    </button>
  );
}

export function Alert({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border border-warn-text/40 bg-warn-bg p-4 text-[14px] leading-normal text-ink">{children}</div>;
}
