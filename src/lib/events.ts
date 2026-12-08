const TZ = "Asia/Kolkata";

const display = new Intl.DateTimeFormat("en-IN", {
  timeZone: TZ,
  dateStyle: "medium",
  timeStyle: "short",
});

export function formatRange(startIso: string, endIso: string) {
  return `${display.format(new Date(startIso))} – ${display.format(new Date(endIso))}`;
}

// Value for <input type="datetime-local">, expressed in IST.
export function toInputValue(iso: string) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(new Date(iso))
    .replace(" ", "T");
}