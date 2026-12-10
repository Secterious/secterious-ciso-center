"use client";
export default function Error({ reset }: { reset: () => void }) {
  return (
    <div className="rounded-lg border border-border bg-surface p-8 text-center">
      <h2 className="text-lg font-semibold">אירעה שגיאה / Something went wrong</h2>
      <button onClick={reset} className="mt-4 rounded-md bg-primary px-4 py-2 text-sm text-primary-fg">נסה שוב / Try again</button>
    </div>
  );
}
