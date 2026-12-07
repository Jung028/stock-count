import { useState } from "react";
import { Dialog } from "~/components/ui/dialog";
import { Chip, Field, inputClass } from "~/components/ui/controls";
import { useToast } from "~/components/ui/toast";
import { mainActionSmall, outlinedAction } from "~/components/ui-classes";
import { saveScheduleServerFn } from "~/server/orders";
import {
  WEEKDAY_NAMES, deliveryDayLabel, nextDeliveryDates, scheduleDays, scheduleLead, type DeliveryMode, type DeliverySchedule,
} from "~/features/orders/domain/delivery-schedule";
import { TextButton } from "./parts";

const PRESETS = [
  { label: "Every day", days: [0, 1, 2, 3, 4, 5, 6] },
  { label: "Weekdays", days: [1, 2, 3, 4, 5] },
  { label: "Mon Wed Fri", days: [1, 3, 5] },
  { label: "Tue Thu", days: [2, 4] },
];

export function sydneyToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Sydney" }).format(new Date());
}

/** "Add supplier" / "Delivery days": when a supplier can deliver and how early to order. */
export function DeliveryDaysDialog({
  name,
  schedule,
  onClose,
  onSaved,
}: {
  /** Empty for a new supplier. */
  name: string;
  schedule: DeliverySchedule | null;
  onClose: () => void;
  onSaved: (name: string) => void;
}) {
  const start = schedule && schedule.mode !== "none" ? schedule : { mode: "days" as DeliveryMode, days: [1, 3, 5], every: 2, leadDays: 1 };
  const [supplier, setSupplier] = useState(name);
  const [mode, setMode] = useState<DeliveryMode>(start.mode);
  const [days, setDays] = useState<number[]>(start.days);
  const [every, setEvery] = useState(String(start.every ?? 2));
  const [lead, setLead] = useState(start.leadDays);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const current: DeliverySchedule = { mode, days, every: Math.max(1, Number(every) || 1), leadDays: lead };
  const shown = supplier.trim() || "this supplier";
  const next = supplier.trim() ? nextDeliveryDates(current, sydneyToday(), 3) : [];

  async function save() {
    if (!supplier.trim()) return toast("Add a supplier name");
    if (mode === "days" && days.length === 0) return toast("Pick at least one delivery day");
    setBusy(true);
    try {
      await saveScheduleServerFn({ data: { name: supplier, schedule: current } });
      toast("Delivery days saved");
      onSaved(supplier.trim());
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      title={name ? "Delivery days" : "Add supplier"}
      subtitle={`When can ${shown} deliver? We use this when you make an order.`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className={outlinedAction} onClick={onClose}>Cancel</button>
          <button type="button" className={mainActionSmall} disabled={busy} onClick={save}>Save</button>
        </>
      }
    >
      <Field label="Supplier name">
        <input className={inputClass} value={supplier} readOnly={!!name} onChange={(event) => setSupplier(event.target.value)} placeholder="e.g. Metro Dairy" />
      </Field>
      <Field label="How do they deliver?">
        <div className="flex flex-wrap gap-2">
          <Chip on={mode === "days"} onClick={() => setMode("days")}>On set weekdays</Chip>
          <Chip on={mode === "every"} onClick={() => setMode("every")}>Every few days</Chip>
          <Chip on={mode === "any"} onClick={() => setMode("any")}>Any day, on request</Chip>
        </div>
      </Field>
      {mode === "days" && (
        <Field label="Which days?">
          <div className="flex flex-wrap items-center gap-2">
            {PRESETS.map((preset, index) => (
              <span key={preset.label} className="flex items-center gap-2">
                {index > 0 && <span className="text-muted">·</span>}
                <TextButton onClick={() => setDays(preset.days)}>{preset.label}</TextButton>
              </span>
            ))}
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {[1, 2, 3, 4, 5, 6, 0].map((day) => (
              <Chip key={day} on={days.includes(day)} onClick={() => setDays((before) => (before.includes(day) ? before.filter((d) => d !== day) : [...before, day]))}>
                {WEEKDAY_NAMES[day]}
              </Chip>
            ))}
          </div>
        </Field>
      )}
      {mode === "every" && (
        <Field label="Delivers every">
          <div className="flex items-center gap-2">
            <input className={`${inputClass} w-[90px]`} type="number" min={1} step={1} inputMode="numeric" value={every} onChange={(event) => setEvery(event.target.value)} />
            <span className="text-muted">days, starting from the first possible day</span>
          </div>
        </Field>
      )}
      {mode === "any" && <p className="text-muted">You can pick any delivery date when you order.</p>}
      <Field label="Order deadline">
        <select className={inputClass} aria-label="Days before delivery" value={lead} onChange={(event) => setLead(Number(event.target.value))}>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => (
            <option key={n} value={n}>{n === 0 ? "Same day as delivery" : n === 1 ? "1 day before delivery" : `${n} days before delivery`}</option>
          ))}
        </select>
      </Field>
      <div className="rounded-2xl bg-sky-soft p-5 text-[14px] leading-normal" data-schedule-summary>
        <b>{scheduleDays(current)}.</b> {scheduleLead(current)}.
        {next.length > 0 && (
          <>
            <br />
            <span className="text-muted">Next possible: {next.map((day) => deliveryDayLabel(day, sydneyToday())).join(" · ")}</span>
          </>
        )}
      </div>
    </Dialog>
  );
}
