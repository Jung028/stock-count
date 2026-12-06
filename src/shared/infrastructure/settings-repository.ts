import { sql } from "./db";

export interface AppSettings {
  businessName: string;
  /** Stock that lasts fewer days than this shows as Low. */
  warnDays: number;
  messageStyle: "Friendly" | "Short";
}

export const DEFAULT_SETTINGS: AppSettings = { businessName: "", warnDays: 3, messageStyle: "Friendly" };

export async function getSettings(): Promise<AppSettings> {
  const rows = await sql`select key, value from settings`;
  const byKey = new Map<string, string>(rows.map((row: { key: string; value: string }): [string, string] => [row.key, row.value]));
  const warnDays = Number(byKey.get("warnDays"));
  const style = byKey.get("messageStyle");
  return {
    businessName: byKey.get("businessName") ?? DEFAULT_SETTINGS.businessName,
    warnDays: warnDays > 0 ? warnDays : DEFAULT_SETTINGS.warnDays,
    messageStyle: style === "Short" ? "Short" : "Friendly",
  };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  for (const [key, value] of Object.entries(settings)) {
    await sql`insert into settings (key, value) values (${key}, ${String(value)}) on conflict (key) do update set value = excluded.value`;
  }
}
