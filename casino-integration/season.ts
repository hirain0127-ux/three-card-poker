
// ---------------------------------------------------------------------------
// Festival dressing by date (老大's request, 2026-12-24): the Christmas
// room — camping string lights, tree, snowman, gifts, burning fireplace,
// 巴拉's Santa outfit, 小山/小楊桃's scarves, and 餵火雞 — stays up for
// the whole of December, through Dec 31, not just to Christmas Day.
// On Jan 1 (元旦) all of it comes down, 巴拉 is back in his usual look,
// feeding is 餵罐罐 again, and a flagpole flies the Republic of China
// flag for a New Year's flag-raising. Every other day is the everyday
// room. The switch happens on its own at midnight — no new build, no
// reload needed.
//
// Dates are Asia/Taipei (2027-01-01, Hirain: 季節同步 — the lobby
// residents 小山/小楊桃/巴拉, the chip-sign avatar and the broadcast
// music all change with the season together, on Taipei time like
// HB小空間, not on each viewer's local date).
// ---------------------------------------------------------------------------

export type RoomSeason = "christmas" | "new-year" | "everyday";

const taipeiDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Taipei",
  month: "numeric",
  day: "numeric",
});

export function roomSeason(date = new Date()): RoomSeason {
  const parts = taipeiDate.formatToParts(date);
  const month = Number(parts.find((p) => p.type === "month")?.value ?? "1");
  const day = Number(parts.find((p) => p.type === "day")?.value ?? "1");
  if (month === 12) return "christmas"; // Dec 1–31
  if (month === 1 && day === 1) return "new-year"; // Jan 1
  return "everyday";
}

export function isChristmasSeason(date = new Date()): boolean {
  return roomSeason(date) === "christmas";
}

export function isNewYearDay(date = new Date()): boolean {
  return roomSeason(date) === "new-year";
}

/** The current season, re-checked regularly so an open room switches
 *  dressing by itself when the date rolls over (Dec 31 → Jan 1). */
