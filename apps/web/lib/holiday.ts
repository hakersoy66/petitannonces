// Seasonal dressing gate: active for the 2026 holiday season only,
// automatically off after 6 January 2027 (Europe/Paris).
export function isHolidaySeason(now: Date = new Date()): boolean {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Paris",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now); // YYYY-MM-DD
    return parts >= "2026-12-01" && parts <= "2027-01-06";
  } catch {
    return false;
  }
}
