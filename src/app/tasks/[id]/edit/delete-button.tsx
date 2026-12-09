"use client";

export default function DeleteButton() {
  return (
    <button
      type="submit"
      className="btn btn-danger"
      onClick={(e) => {
        if (!confirm("Delete this task? This cannot be undone.")) {
          e.preventDefault();
        }
      }}
    >
      Delete task
    </button>
  );
}