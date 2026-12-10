"use client";

import { useState } from "react";

const input =
  "w-full rounded-lg border px-3 py-2 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400";

type Initial = {
  start_date: string | null;
  end_date: string | null;
  start_time: string | null;
  end_time: string | null;
};

export default function ScheduleFields({ initial }: { initial?: Initial }) {
  const [noDate, setNoDate] = useState(initial ? initial.start_date === null : false);
  const [noTime, setNoTime] = useState(initial ? initial.start_time === null : false);
  const timeOff = noDate || noTime;

  const endDefault =
    initial?.end_date && initial.end_date !== initial.start_date
      ? initial.end_date
      : "";

  return (
    <div className="space-y-3">
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="no_date"
          checked={noDate}
          onChange={(e) => setNoDate(e.target.checked)}
        />
        No date yet
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1">
          <span className="text-sm font-medium">Starts on</span>
          <input
            type="date"
            name="start_date"
            required={!noDate}
            disabled={noDate}
            defaultValue={initial?.start_date ?? ""}
            className={input}
          />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-medium">
            Ends on <span className="font-normal text-slate-500">(empty = one day)</span>
          </span>
          <input
            type="date"
            name="end_date"
            disabled={noDate}
            defaultValue={endDefault}
            className={input}
          />
        </label>
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="no_time"
          checked={noTime}
          disabled={noDate}
          onChange={(e) => setNoTime(e.target.checked)}
        />
        Time not decided
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1">
          <span className="text-sm font-medium">Start time (IST)</span>
          <input
            type="time"
            name="start_time"
            disabled={timeOff}
            defaultValue={initial?.start_time?.slice(0, 5) ?? ""}
            className={input}
          />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-medium">End time (IST, optional)</span>
          <input
            type="time"
            name="end_time"
            disabled={timeOff}
            defaultValue={initial?.end_time?.slice(0, 5) ?? ""}
            className={input}
          />
        </label>
      </div>
    </div>
  );
}