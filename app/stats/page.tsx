"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import ProfileMenu from "../profile-menu";
import Presence from "../presence";

type Row = {
  user_id: string;
  studied_on: string;
  subject: string;
  duration_min: number;
  profiles: { display_name: string } | null;
};

const today = () => new Date().toLocaleDateString("en-CA");

const fmt = (m: number) => {
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (!h) return `${r}m`;
  return r ? `${h}h ${r}m` : `${h}h`;
};

function addDays(s: string, n: number) {
  const d = new Date(s + "T00:00:00");
  d.setDate(d.getDate() + n);
  return d.toLocaleDateString("en-CA");
}

function mondayOf(s: string) {
  const d = new Date(s + "T00:00:00");
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.toLocaleDateString("en-CA");
}

function streaks(dates: Set<string>) {
  let cur = 0;
  let d = dates.has(today()) ? today() : addDays(today(), -1);
  while (dates.has(d)) {
    cur++;
    d = addDays(d, -1);
  }
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const s of [...dates].sort()) {
    run = prev && addDays(prev, 1) === s ? run + 1 : 1;
    best = Math.max(best, run);
    prev = s;
  }
  return { cur, best };
}

function DayStrip({
  days,
  rows,
}: {
  days: string[];
  rows: { name: string; color: string; studied: Set<string> }[];
}) {
  const cols = { gridTemplateColumns: "repeat(7, minmax(0, 2.75rem))" };
  const label = (d: string, o: Intl.DateTimeFormatOptions) =>
    new Date(d + "T00:00:00").toLocaleDateString("en-IN", o);
  return (
    <div>
      {rows.map((r) => (
        <div key={r.name} className="mb-5">
          <p className="mb-2 text-sm">
            {r.name}
            <span className="ml-2 text-graphite">
              {days.filter((d) => r.studied.has(d)).length} of 7 days
            </span>
          </p>
          <div className="grid justify-between gap-1.5" style={cols}>
            {days.map((d) => (
              <i
                key={d}
                title={`${label(d, { day: "numeric", month: "short" })}: ${
                  r.studied.has(d) ? "studied" : "did not study"
                }`}
                className="aspect-square rounded-full"
                style={{ background: r.studied.has(d) ? r.color : "var(--c-rule)" }}
              />
            ))}
          </div>
        </div>
      ))}
      <div className="grid justify-between gap-1.5" style={cols}>
        {days.map((d) => (
          <span key={d} className="text-center text-sm font-medium text-graphite">
            {label(d, { weekday: "narrow" })}
          </span>
        ))}
      </div>
    </div>
  );
}

function Dashboard({
  rows,
  initialGoals,
  meId,
}: {
  rows: Row[];
  initialGoals: Record<string, number>;
  meId: string;
}) {
  const [goals, setGoals] = useState(initialGoals);
  const [goalInput, setGoalInput] = useState(
    initialGoals[meId] ? String(initialGoals[meId] / 60) : ""
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const t = today();
  const wk = mondayOf(t);
  const mine = rows.filter((r) => r.user_id === meId);
  const theirs = rows.filter((r) => r.user_id !== meId);
  const sum = (a: Row[]) => a.reduce((s, r) => s + r.duration_min, 0);

  const other = rows.find((r) => r.user_id !== meId);
  const friendName = other?.profiles?.display_name ?? "Friend";
  const friendId = other?.user_id ?? Object.keys(initialGoals).find((k) => k !== meId) ?? null;

  const weekMine = sum(mine.filter((r) => r.studied_on >= wk));
  const weekTheirs = sum(theirs.filter((r) => r.studied_on >= wk));

  const myStreak = streaks(new Set(mine.map((r) => r.studied_on)));
  const theirStreak = streaks(new Set(theirs.map((r) => r.studied_on)));


  // subjects (case-insensitive)
  const subj = new Map<string, { label: string; v: [number, number] }>();
  for (const r of rows) {
    const key = r.subject.trim().toLowerCase();
    const e = subj.get(key) ?? { label: r.subject.trim(), v: [0, 0] as [number, number] };
    e.v[r.user_id === meId ? 0 : 1] += r.duration_min;
    subj.set(key, e);
  }
  const subjects = [...subj.values()]
    .sort((a, b) => b.v[0] + b.v[1] - (a.v[0] + a.v[1]))
    .slice(0, 8);
  const subjMax = Math.max(1, ...subjects.map((s) => s.v[0] + s.v[1]));

  // last 14 days
  const days14 = Array.from({ length: 7 }, (_, i) => addDays(t, i - 6));
  const myDates = new Set(mine.map((r) => r.studied_on));
  const theirDates = new Set(theirs.map((r) => r.studied_on));

  async function saveGoal(e: React.FormEvent) {
    e.preventDefault();
    const mins = Math.round(parseFloat(goalInput) * 60);
    if (!mins || mins < 1) {
      setError("Enter hours per week, like 10.");
      return;
    }
    setSaving(true);
    setError("");
    const { error: err } = await supabase
      .from("goals")
      .upsert({ user_id: meId, weekly_minutes: mins, updated_at: new Date().toISOString() });
    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }
    setGoals((g) => ({ ...g, [meId]: mins }));
  }

  const goalRows = [
    { name: "You", id: meId, week: weekMine, color: "bg-you" },
    { name: friendName, id: friendId, week: weekTheirs, color: "bg-friend" },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-5 pb-24">
            <header className="sticky top-0 z-10 -mx-5 flex items-center justify-between bg-chalk/80 px-5 py-4 backdrop-blur">
        <h1 className="text-lg font-semibold tracking-tight">Stats</h1>
        <div className="flex items-center gap-3">
          <Presence name={friendName} />
          <ProfileMenu current="stats" />
        </div>
      </header>

      <section className="card p-5">
        <h2 className="mb-4 font-medium">Weekly goal</h2>
        <div className="space-y-4">
          {goalRows.map((g, i) => {
            const goal = g.id ? goals[g.id] : undefined;
            const pct = goal ? Math.min(100, (g.week / goal) * 100) : 0;
            return (
              <div key={i}>
                <div className="mb-1.5 flex items-baseline justify-between text-sm">
                  <span>{g.name}</span>
                  <span className="tabular-nums text-graphite">
                    {goal
                      ? g.week >= goal
                        ? `${fmt(g.week)} of ${fmt(goal)}, goal reached`
                        : `${fmt(g.week)} of ${fmt(goal)}, ${fmt(goal - g.week)} to go`
                      : `${fmt(g.week)} this week, no goal set`}
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-chalk">
                  <div
                    className={`h-full rounded-full transition-[width] duration-500 ${g.color}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
        <form onSubmit={saveGoal} className="mt-5 flex flex-wrap items-center gap-2">
          <label htmlFor="goal" className="text-sm text-graphite">
            Your goal
          </label>
          <input
            id="goal"
            type="number"
            min="0.5"
            step="0.5"
            placeholder="10"
            value={goalInput}
            onChange={(e) => setGoalInput(e.target.value)}
            className="field w-24"
          />
          <span className="text-sm text-graphite">hours per week</span>
          <button type="submit" disabled={saving} className="btn h-10">
            {saving ? "Saving…" : "Save goal"}
          </button>
        </form>
        {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
      </section>

      <section className="card p-5">
        <h2 className="mb-4 font-medium">Streaks</h2>
        <div className="grid grid-cols-[1fr_auto_auto] gap-x-8 gap-y-3 text-sm">
          <span />
          <span className="text-right text-graphite">Current</span>
          <span className="text-right text-graphite">Longest</span>
          {[
            { name: "You", s: myStreak, c: "bg-you" },
            { name: friendName, s: theirStreak, c: "bg-friend" },
          ].map((r, i) => (
            <div key={i} className="contents">
              <span className="flex items-center gap-2">
                <i className={`h-2 w-2 rounded-full ${r.c}`} />
                {r.name}
              </span>
              <span className="text-right font-medium tabular-nums">{r.s.cur} days</span>
              <span className="text-right tabular-nums">{r.s.best} days</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card p-5">
        <h2 className="mb-4 font-medium">Subjects</h2>
        {subjects.length === 0 ? (
          <p className="text-sm text-graphite">Log a session to see subjects here.</p>
        ) : (
          <div className="space-y-3">
            {subjects.map((s) => {
              const tot = s.v[0] + s.v[1];
              return (
                <div
                  key={s.label}
                  className="grid grid-cols-[7rem_1fr_4.5rem] items-center gap-3 text-sm"
                >
                  <span className="truncate">{s.label}</span>
                  <div className="h-2.5 rounded-full bg-chalk">
                    <div
                      className="flex h-full overflow-hidden rounded-full"
                      style={{ width: `${(tot / subjMax) * 100}%` }}
                    >
                      <div className="bg-you" style={{ width: `${(s.v[0] / tot) * 100}%` }} />
                      <div className="bg-friend" style={{ width: `${(s.v[1] / tot) * 100}%` }} />
                    </div>
                  </div>
                  <span className="text-right tabular-nums text-graphite">{fmt(tot)}</span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="card p-5">
                <h2 className="mb-1 font-medium">Last 14 days</h2>
        <p className="mb-5 text-sm text-graphite">
          A filled dot means that day had a study session.
        </p>
        <DayStrip
          days={days14}
          rows={[
            { name: "You", color: "var(--c-you)", studied: myDates },
            { name: friendName, color: "var(--c-friend)", studied: theirDates },
          ]}
        />
      </section>
    </div>
  );
}

export default function StatsPage() {
  const router = useRouter();
  const [meId, setMeId] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [goals, setGoals] = useState<Record<string, number>>({});
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data } = await supabase.auth.getSession();
      const s = data.session;
      if (!s) {
        router.replace("/login");
        return;
      }
      const [l, g] = await Promise.all([
        supabase
          .from("study_logs")
          .select("user_id, studied_on, subject, duration_min, profiles(display_name)")
          .order("studied_on", { ascending: false })
          .limit(1000),
        supabase.from("goals").select("user_id, weekly_minutes"),
      ]);
      if (!alive) return;
      if (l.error) setError(l.error.message);
      if (g.error) setError(g.error.message);
      const map: Record<string, number> = {};
      for (const x of g.data ?? []) map[x.user_id] = x.weekly_minutes;
      setRows((l.data ?? []) as unknown as Row[]);
      setGoals(map);
      setMeId(s.user.id);
    })();
    return () => {
      alive = false;
    };
  }, [router]);

  if (meId === null) {
    return <p className="p-8 text-graphite">{error || "Loading…"}</p>;
  }
  return <Dashboard rows={rows} initialGoals={goals} meId={meId} />;
}