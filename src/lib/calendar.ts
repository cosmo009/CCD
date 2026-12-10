function ymd(d: Date) {
  return d.toISOString().slice(0, 10);
}

export function parseMonth(m: string | undefined, today: string) {
  const ok = !!m && /^\d{4}-(0[1-9]|1[0-2])$/.test(m);
  const value = ok ? (m as string) : today.slice(0, 7);
  const [year, month] = value.split("-").map(Number);
  return { value, year, month };
}

export function addMonths(value: string, delta: number) {
  const [y, m] = value.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7);
}

// Every day in the month grid (Sunday-first, whole weeks).
export function monthGrid(year: number, month: number) {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const start = new Date(first);
  start.setUTCDate(1 - first.getUTCDay());

  const last = new Date(Date.UTC(year, month, 0));
  const end = new Date(last);
  end.setUTCDate(last.getUTCDate() + (6 - last.getUTCDay()));

  const days: string[] = [];
  for (const d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    days.push(ymd(d));
  }
  return days;
}

export function keysBetween(startKey: string, endKey: string) {
  const out: string[] = [];
  const d = new Date(`${startKey}T00:00:00Z`);
  const end = new Date(`${endKey}T00:00:00Z`);
  for (let i = 0; d <= end && i < 400; i++) {
    out.push(ymd(d));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

export function monthLabel(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  }).format(new Date(`${value}-01T00:00:00Z`));
}

export function dayLabel(key: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date(`${key}T00:00:00Z`));
}