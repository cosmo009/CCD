export const CATEGORY_LABEL: Record<string, string> = {
  online: "Online process",
  offline: "Offline process",
  training: "Training",
};

// Chip / badge colours. Cancelled always wins and turns grey.
export function eventTone(category: string, cancelled: boolean) {
  if (cancelled) return "bg-slate-200 text-slate-600 border-slate-300";
  if (category === "online") return "bg-yellow-100 text-yellow-900 border-yellow-300";
  if (category === "training") return "bg-blue-100 text-blue-900 border-blue-300";
  return "bg-red-100 text-red-900 border-red-300";
}

export function eventAccent(category: string, cancelled: boolean) {
  if (cancelled) return "border-l-slate-400";
  if (category === "online") return "border-l-yellow-400";
  if (category === "training") return "border-l-blue-500";
  return "border-l-red-500";
}

const dateFmt = new Intl.DateTimeFormat("en-IN", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
  year: "numeric",
});

export function fmtDate(key: string) {
  return dateFmt.format(new Date(`${key}T00:00:00Z`));
}

// "14:30:00" -> "2:30 pm"
export function fmtClock(t: string | null) {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${h >= 12 ? "pm" : "am"}`;
}

type When = {
  start_date: string | null;
  end_date: string | null;
  start_time: string | null;
  end_time: string | null;
};

export function whenLabel(e: When) {
  if (!e.start_date) return "Date not decided";
  const end = e.end_date ?? e.start_date;
  const clock = (t: string | null) => (t ? ` ${fmtClock(t)}` : "");

  if (end === e.start_date) {
    if (!e.start_time) return `${fmtDate(e.start_date)} · time not set`;
    return `${fmtDate(e.start_date)} · ${fmtClock(e.start_time)}${
      e.end_time ? ` – ${fmtClock(e.end_time)}` : ""
    }`;
  }
  return `${fmtDate(e.start_date)}${clock(e.start_time)} – ${fmtDate(end)}${clock(e.end_time)}`;
}