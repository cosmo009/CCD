import { shortDateKey } from "@/lib/tasks";

type Props = {
  action: (formData: FormData) => void | Promise<void>;
  people: { id: string; full_name: string }[];
  events: { id: string; title: string; start_time: string | null }[];
  submitLabel: string;
  error?: string;
  task?: {
    id: string;
    title: string;
    description: string | null;
    assigned_to: string | null;
    due_date: string | null;
    status: string;
    event_id: string | null;
    visibility: string;
  };
};

const input = "w-full rounded-lg border px-3 py-2";

export default function TaskForm({
  action,
  people,
  events,
  submitLabel,
  error,
  task,
}: Props) {
  return (
    <form action={action} className="space-y-4">
      {error && (
        <p className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}
      {task && <input type="hidden" name="id" value={task.id} />}

      <label className="block space-y-1">
        <span className="text-sm font-medium">Title</span>
        <input
          name="title"
          required
          defaultValue={task?.title}
          className={input}
        />
      </label>

      <label className="block space-y-1">
        <span className="text-sm font-medium">Assigned to</span>
        <select
          name="assigned_to"
          defaultValue={task?.assigned_to ?? ""}
          className={input}
        >
          <option value="">Unassigned</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.full_name}
            </option>
          ))}
        </select>
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1">
          <span className="text-sm font-medium">Due date</span>
          <input
            type="date"
            name="due_date"
            defaultValue={task?.due_date ?? ""}
            className={input}
          />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-medium">Status</span>
          <select
            name="status"
            defaultValue={task?.status ?? "todo"}
            className={input}
          >
            <option value="todo">To do</option>
            <option value="in_progress">In progress</option>
            <option value="done">Done</option>
          </select>
        </label>
      </div>

      <label className="block space-y-1">
        <span className="text-sm font-medium">Related event (optional)</span>
        <select
          name="event_id"
          defaultValue={task?.event_id ?? ""}
          className={input}
        >
          <option value="">None</option>
          {events.map((e) => (
            <option key={e.id} value={e.id}>
              {e.title}{e.start_date ? (${shortDateKey(e.start_date)}) : ""}
            </option>
          ))}
        </select>
      </label>

      <label className="block space-y-1">
        <span className="text-sm font-medium">Description</span>
        <textarea
          name="description"
          rows={4}
          defaultValue={task?.description ?? ""}
          className={input}
        />
      </label>

      <label className="block space-y-1">
        <span className="text-sm font-medium">Who can see this?</span>
        <select
          name="visibility"
          defaultValue={task?.visibility ?? "internal"}
          className={input}
        >
          <option value="internal">Internal (committee only)</option>
          <option value="students">Visible to students</option>
        </select>
      </label>

      <button
        type="submit"
        className="btn btn-primary"
      >
        {submitLabel}
      </button>
    </form>
  );
}