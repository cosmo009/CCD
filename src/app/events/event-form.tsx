import ScheduleFields from "./schedule-fields";

type Contacts = {
  poc1_name: string | null;
  poc1_phone: string | null;
  poc1_email: string | null;
  poc2_name: string | null;
  poc2_phone: string | null;
  poc2_email: string | null;
};

type Props = {
  action: (formData: FormData) => void | Promise<void>;
  companies: { name: string }[];
  submitLabel: string;
  error?: string;
  event?: {
    id: string;
    title: string;
    description: string | null;
    location: string | null;
    visibility: string;
    category: string;
    start_date: string | null;
    end_date: string | null;
    start_time: string | null;
    end_time: string | null;
    companyName: string;
    contacts: Contacts | null;
  };
};

const input = "w-full rounded-lg border px-3 py-2";

function PocFields({ n, c }: { n: 1 | 2; c?: Contacts | null }) {
  const val = (k: "name" | "phone" | "email") =>
    (c ? c[`poc${n}_${k}` as keyof Contacts] : "") ?? "";
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">POC {n}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <input
          name={`poc${n}_name`}
          placeholder="Name"
          defaultValue={val("name")}
          className={input}
        />
        <input
          name={`poc${n}_phone`}
          type="tel"
          placeholder="Phone"
          defaultValue={val("phone")}
          className={input}
        />
        <input
          name={`poc${n}_email`}
          type="email"
          placeholder="Email"
          defaultValue={val("email")}
          className={input}
        />
      </div>
    </div>
  );
}

export default function EventForm({
  action,
  companies,
  submitLabel,
  error,
  event,
}: Props) {
  return (
    <form action={action} className="space-y-6">
      {error && (
        <p className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}
      {event && <input type="hidden" name="id" value={event.id} />}

      <section className="card space-y-4">
        <h2 className="font-semibold">Details</h2>

        <label className="block space-y-1">
          <span className="text-sm font-medium">Name</span>
          <input
            name="title"
            required
            defaultValue={event?.title}
            className={input}
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-sm font-medium">Type</span>
            <select
              name="category"
              defaultValue={event?.category ?? "online"}
              className={input}
            >
              <option value="online">Online process (yellow)</option>
              <option value="offline">Offline process (red)</option>
              <option value="training">Training (blue)</option>
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-sm font-medium">Company (optional)</span>
            <input
              name="company"
              list="company-options"
              defaultValue={event?.companyName}
              placeholder="Type to search, or enter a new one"
              className={input}
            />
            <datalist id="company-options">
              {companies.map((c) => (
                <option key={c.name} value={c.name} />
              ))}
            </datalist>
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
            rows={3}
            defaultValue={event?.description ?? ""}
            className={input}
          />
        </label>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">When</h2>
        <ScheduleFields initial={event} />
      </section>

      <section className="card space-y-4">
        <div>
          <h2 className="font-semibold">Points of contact</h2>
          <p className="text-sm text-slate-600">
            Only committee members can see these, even if the event is shared
            with students.
          </p>
        </div>
        <PocFields n={1} c={event?.contacts} />
        <PocFields n={2} c={event?.contacts} />
      </section>

      <section className="card space-y-2">
        <h2 className="font-semibold">Who can see this event?</h2>
        <select
          name="visibility"
          defaultValue={event?.visibility ?? "internal"}
          className={input}
        >
          <option value="internal">Internal (committee only)</option>
          <option value="students">Visible to students</option>
        </select>
      </section>

      <button type="submit" className="btn btn-primary">
        {submitLabel}
      </button>
    </form>
  );
}