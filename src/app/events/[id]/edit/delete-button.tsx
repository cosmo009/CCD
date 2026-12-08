"use client";

export default function DeleteButton() {
  return (
    <button
      type="submit"
      className="rounded-lg border border-red-300 px-4 py-2 text-red-700"
      onClick={(e) => {
        if (!confirm("Delete this event? This cannot be undone.")) {
          e.preventDefault();
        }
      }}
    >
      Delete event
    </button>
  );
}