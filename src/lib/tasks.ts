const TZ = "Asia/Kolkata";

export const STATUS_LABEL: Record<string, string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
};

// Today's date in IST as YYYY-MM-DD.
export function todayIST() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: TZ }).format(new Date());
}

// due_date is a plain date (YYYY-MM-DD).
export function formatDue(d: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: TZ,
    dateStyle: "medium",
  }).format(new Date(`${d}T00:00:00+05:30`));
}

export function shortDate(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: TZ,
    day: "numeric",
    month: "short",
  }).format(new Date(iso));
}

export function shortDateKey(d: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
  }).format(new Date(`${d}T00:00:00Z`));
}