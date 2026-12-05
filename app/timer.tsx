"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

type Status = "running" | "paused" | "stopped";
type State = { status: Status; base: number; since: number | null };

const KEY = "study-timer-v2";
const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

const getRaw = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

function write(s: State | null) {
  try {
    if (s) localStorage.setItem(KEY, JSON.stringify(s));
    else localStorage.removeItem(KEY);
  } catch {}
  listeners.forEach((l) => l());
}

function parse(raw: string | null): State | null {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw);
    if (s && typeof s.base === "number" && ["running", "paused", "stopped"].includes(s.status)) {
      return s as State;
    }
  } catch {}
  return null;
}

const elapsedMs = (s: State, now: number) =>
  s.base + (s.status === "running" && s.since ? Math.max(0, now - s.since) : 0);

const minutesOf = (ms: number) => Math.min(1440, Math.max(1, Math.round(ms / 60000)));

const pad = (n: number) => String(n).padStart(2, "0");

const dur = (m: number) => {
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (!h) return `${r}m`;
  return r ? `${h}h ${r}m` : `${h}h`;
};

// call after a session is saved: clears a stopped timer
export function finishTimer() {
  const s = parse(getRaw());
  if (s?.status === "stopped") write(null);
}

function useTimer() {
  const raw = useSyncExternalStore(subscribe, getRaw, () => null);
  const state = useMemo(() => parse(raw), [raw]);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (state?.status !== "running") return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [state?.status]);

  return { state, ms: state ? elapsedMs(state, now) : 0 };
}

function start() {
  write({ status: "running", base: 0, since: Date.now() });
  window.scrollTo({ top: 0, behavior: "smooth" });
}
const pause = (s: State) => write({ status: "paused", base: elapsedMs(s, Date.now()), since: null });
const resume = (s: State) => write({ status: "running", base: s.base, since: Date.now() });
function stop(s: State) {
  const ms = elapsedMs(s, Date.now());
  write({ status: "stopped", base: ms, since: null });
  return minutesOf(ms);
}
const discard = () => write(null);

const goToForm = () =>
  document.getElementById("log-form")?.scrollIntoView({ behavior: "smooth", block: "center" });

export function TimerButton() {
  const { state } = useTimer();
  if (!state) {
    return (
      <button type="button" onClick={start} className="pill">
        Start timer
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      className="pill"
    >
      Back to timer
    </button>
  );
}

export function TimerPanel({ onStop }: { onStop: (minutes: number) => void }) {
  const { state, ms } = useTimer();
  if (!state) return null;

  const sec = Math.floor(ms / 1000);
  const clock = `${pad(Math.floor(sec / 3600))}:${pad(Math.floor((sec % 3600) / 60))}:${pad(sec % 60)}`;
  const R = 120;
  const C = 2 * Math.PI * R;
  const pct = (sec % 3600) / 3600;
  const running = state.status === "running";
  const label = running ? "Studying" : state.status === "paused" ? "Paused" : "Stopped";

  return (
    <section
      className="rise relative flex min-h-[100svh] flex-col items-center justify-center gap-8 px-5 text-center"
      style={{ background: "color-mix(in srgb, var(--c-you) 9%, var(--c-chalk))" }}
    >
      <p className="flex items-center gap-2 text-base text-graphite">
        <i className={`h-2 w-2 rounded-full bg-you ${running ? "animate-pulse" : ""}`} />
        {label}
      </p>

      <div className="relative grid place-items-center">
        <svg
          viewBox="0 0 300 300"
          className="h-auto w-[min(78vw,300px)] -rotate-90"
          aria-hidden="true"
        >
          <circle cx="150" cy="150" r={R} fill="none" stroke="var(--c-rule)" strokeWidth="10" />
          <circle
            cx="150"
            cy="150"
            r={R}
            fill="none"
            stroke="var(--c-you)"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - pct)}
            style={{ transition: "stroke-dashoffset 0.3s linear" }}
          />
        </svg>
        <span className="absolute text-[clamp(1.8rem,9vw,2.6rem)] font-semibold tabular-nums">
          {clock}
        </span>
      </div>

      {state.status === "stopped" && (
        <p className="max-w-xs text-sm text-graphite">
          {dur(minutesOf(ms))} is filled in below. Add the subject and topic, then press Add.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-center gap-3">
        {state.status === "running" && (
          <>
            <button className="btn btn-outline" onClick={() => pause(state)}>
              Pause
            </button>
            <button className="btn btn-accent" onClick={() => onStop(stop(state))}>
              Stop
            </button>
          </>
        )}
        {state.status === "paused" && (
          <>
            <button className="btn btn-outline" onClick={() => resume(state)}>
              Resume
            </button>
            <button className="btn btn-accent" onClick={() => onStop(stop(state))}>
              Stop
            </button>
          </>
        )}
        {state.status === "stopped" && (
          <>
            <button className="btn btn-accent" onClick={goToForm}>
              Fill in details
            </button>
            <button className="btn btn-outline" onClick={() => resume(state)}>
              Resume
            </button>
          </>
        )}
        <button
          className="ghost"
          onClick={() => {
            if (confirm("Discard this timer?")) discard();
          }}
        >
          Discard
        </button>
      </div>

      <button
        onClick={goToForm}
        className="absolute bottom-6 flex flex-col items-center gap-1 text-sm text-graphite hover:text-ink"
      >
        Scroll down to your log
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="animate-bounce"
          aria-hidden="true"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
    </section>
  );
}