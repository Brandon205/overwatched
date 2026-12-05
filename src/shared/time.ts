const pad = (n: number) => String(n).padStart(2, '0');

/** The "day" a moment belongs to, as YYYY-MM-DD. Days start at `resetHour` local time. */
export function dayKey(date: Date, resetHour: number): string {
  const shifted = new Date(date.getTime() - resetHour * 3_600_000);
  return `${shifted.getFullYear()}-${pad(shifted.getMonth() + 1)}-${pad(shifted.getDate())}`;
}

/** The last `count` day keys ending today, oldest first. */
export function recentDayKeys(now: Date, resetHour: number, count: number): string[] {
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    keys.push(dayKey(new Date(now.getTime() - i * 86_400_000), resetHour));
  }
  return keys;
}

/** 4_320_000 → "1h 12m", 300_000 → "5m", 20_000 → "20s". */
export function formatDuration(ms: number): string {
  const totalMin = Math.floor(ms / 60_000);
  if (totalMin < 1) return `${Math.floor(ms / 1000)}s`;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function formatHour(hour: number): string {
  if (hour === 0) return '12 AM';
  if (hour === 12) return '12 PM';
  return hour < 12 ? `${hour} AM` : `${hour - 12} PM`;
}
