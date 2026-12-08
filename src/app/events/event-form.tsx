import { toInputValue } from "@/lib/events";

type Props = {
  action: (formData: FormData) => void | Promise<void>;
  companies: { name: string }[];
  submitLabel: string;
  error?: string;
  event?: {
    id: string;
    title: string;
    description: string | null;
    start_time: string;
    end_time: string;
    location: string | null;
    visibility: string;
    companyName: string;
  };
};

const input = "w-full rounded-lg border px-3 py-2";

export default function EventForm({
  action,
  companies,
  submitLabel,
  error,
  event,
}: Props) {
  return (
    <form action={action} className="space-y-4">
      {error && (
        <p className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}
      {event && <input type="hidden" name="id" value={event.id} />}

      <label className="block space-y-1">
        <span className="text-sm font-medium">Title</span>
        <input
          name="title"
          required
          defaultValue={event?.title}
          className={input}
        />
      </label>

      <label className="block space-y-1">
        <span className="text-sm font-medium">Company (optional)</span>
        <input
          name="company"
          list="company-options"
          defaultValue={event?.companyName}
          placeholder="Type to search, or enter a new company"
          className={input}
        />
        <datalist id="company-options">
          {companies.map((c) => (
            <option key={c.name} value={c.name} />
          ))}
        </datalist>
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1">
          <span className="text-sm font-medium">Starts (IST)</span>
          <input
            type="datetime-local"
            name="start_time"
            required
            defaultValue={event ? toInputValue(event.start_time) : undefined}
            className={input}
          />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-medium">Ends (IST)</span>
          <input
            type="datetime-local"
            name="end_time"
            required
            defaultValue={event ? toInputValue(event.end_time) : undefined}
            className={input}
          />
        </label>
      </div>

      <label className="block space-y-1">
        <span className="text-sm font-medium">Location</span>
        <input
          name="location"
          defaultValue={event?.location ?? ""}
          className={input}
        />
      </label>

      <label className="block space-y-1">
        <span className="text-sm font-medium">Description</span>
        <textarea
          name="description"
          rows={4}
          defaultValue={event?.description ?? ""}
          className={input}
        />
      </label>

      <label className="block space-y-1">
        <span className="text-sm font-medium">Who can see this?</span>
        <select
          name="visibility"
          defaultValue={event?.visibility ?? "internal"}
          className={input}
        >
          <option value="internal">Internal (committee only)</option>
          <option value="students">Visible to students</option>
        </select>
      </label>

      <button
        type="submit"
        className="rounded-lg bg-black px-4 py-2 text-white"
      >
        {submitLabel}
      </button>
    </form>
  );
}