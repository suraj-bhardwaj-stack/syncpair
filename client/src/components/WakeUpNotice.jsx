import { useEffect, useState } from "react";

// The free backend sleeps when idle. After a few seconds of waiting,
// tell the user why instead of leaving the page looking stuck.
export default function WakeUpNotice({ text = "Loading...", color = "text-slate-500" }) {
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), 3000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <p role="status" className={`flex items-center justify-center gap-2 text-sm ${color}`}>
      <span className="h-4 w-4 shrink-0 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
      {isSlow ? "Waking up the server. This can take up to a minute..." : text}
    </p>
  );
}
