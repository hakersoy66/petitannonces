export type HolidayMode = "auto" | "on" | "off";

export function isHolidaySeason(mode: HolidayMode, now = new Date()): boolean {
  if (mode !== "auto") return mode === "on";
  const parts = new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Europe/Paris", month: "numeric", day: "numeric",
  }).formatToParts(now);
  const month = Number(parts.find(p => p.type === "month")?.value);
  const day = Number(parts.find(p => p.type === "day")?.value);
  return month === 12 || (month === 1 && day <= 6);
}
