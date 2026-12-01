const manilaDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" });
const DAY = 86_400_000;

export function manilaDateKey(value: string | Date): string {
  return manilaDay.format(new Date(value));
}

/** manila midnight (utc+8, no daylight saving) `daysAgo` days before the day containing `now`. negative is later */
export function manilaMidnight(now: string, daysAgo = 0): string {
  return new Date(Date.parse(`${manilaDateKey(now)}T00:00:00+08:00`) - daysAgo * DAY).toISOString();
}
