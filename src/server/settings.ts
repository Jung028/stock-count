import { createServerFn } from "@tanstack/react-start";
import { getSettings, saveSettings, type AppSettings } from "~/shared/infrastructure/settings-repository";
import { clearAllData } from "~/shared/infrastructure/clear-all";

export const settingsServerFn = createServerFn({ method: "GET" }).handler(() => getSettings());

export const saveSettingsServerFn = createServerFn({ method: "POST" })
  .validator((data: AppSettings): AppSettings => ({
    businessName: data.businessName.trim(),
    warnDays: [3, 5, 7].includes(data.warnDays) ? data.warnDays : 3,
    messageStyle: data.messageStyle === "Short" ? "Short" : "Friendly",
  }))
  .handler(({ data }) => saveSettings(data));

/** Settings › Test data › Clear all data. */
export const clearAllServerFn = createServerFn({ method: "POST" }).handler(() => clearAllData());
