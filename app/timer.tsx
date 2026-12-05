"use client";

import { useEffect, useState } from "react";

const KEY = "study-timer-start";

function read(): number | null {
  try {
    const v = localStorage.getItem(KEY);
    return v ? Number(v) : null;
  } catch {
    return null;
  }
}

function clock(secs: number) {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export default function Timer({ onStop }: { onStop: (minutes: number) => void }) {
  const [startedAt, setStartedAt] = useState<number | null>(read);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (startedAt === null) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [startedAt]);

  function start() {
    const t = Date.now();
    try {
      localStorage.setItem(KEY, String(t));
    } catch {}
    setStartedAt(t);
    setNow(t);
  }

  function clear() {
    try {
      localStorage.removeItem(KEY);
    } catch {}
    setStartedAt(null);
  }

  function stop() {
    if (startedAt === null) return;
    const minutes = Math.max(1, Math.round((Date.now() - startedAt) / 60000));
    clear();
    onStop(minutes);
  }

  if (startedAt === null) {
    return (
      <button type="button" onClick={start} className="ghost">
        Start timer
      </button>
    );
  }

  const secs = Math.max(0, Math.floor((now - startedAt) / 1000));
  return (
    <div className="flex items-center gap-1">
      <span className="mr-1 flex items-center gap-2 rounded-full bg-chalk px-3 py-1 tabular-nums">
        <i className="h-2 w-2 animate-pulse rounded-full bg-you" />
        {clock(secs)}
      </span>
      <button type="button" onClick={stop} className="ghost">
        Stop
      </button>
      <button type="button" onClick={clear} className="ghost">
        Discard
      </button>
    </div>
  );
}