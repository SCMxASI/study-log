"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Log = {
  id: string;
  user_id: string;
  studied_on: string;
  subject: string;
  title: string;
  duration_min: number;
  notes: string | null;
  profiles: { display_name: string } | null;
};

const BAR_MAX = 180; // a full bar = 3 hours

const today = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD, local time

const fmt = (m: number) => {
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (!h) return `${r}m`;
  return r ? `${h}h ${r}m` : `${h}h`;
};

function dayLabel(d: string) {
  if (d === today()) return "Today";
  const y = new Date();
  y.setDate(y.getDate() - 1);
  if (d === y.toLocaleDateString("en-CA")) return "Yesterday";
  return new Date(d + "T00:00:00").toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

const field =
  "h-10 rounded-md border border-rule bg-white px-3 text-sm outline-none focus:border-ink focus-visible:ring-2 focus-visible:ring-ink/20";

export default function Home() {
  const router = useRouter();
  const [me, setMe] = useState<{ id: string; email: string } | null>(null);
  const [logs, setLogs] = useState<Log[]>([]);
  const [subject, setSubject] = useState("");
  const [title, setTitle] = useState("");
  const [minutes, setMinutes] = useState("");
  const [date, setDate] = useState("");
  const [notes, setNotes] = useState("");
  const [showNotes, setShowNotes] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { data, error: err } = await supabase
      .from("study_logs")
      .select("*, profiles(display_name)")
      .order("studied_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(300);
    if (err) setError(err.message);
    else setLogs((data ?? []) as unknown as Log[]);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const s = data.session;
      if (!s) {
        router.replace("/login");
        return;
      }
            setMe({ id: s.user.id, email: s.user.email ?? "" });
      setDate((d) => d || today());
      load();
    });
  }, [router, load]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const mins = parseInt(minutes, 10);
    if (!subject.trim() || !title.trim() || !mins || mins < 1) {
      setError("Fill in subject, topic and minutes.");
      return;
    }
    setSaving(true);
    setError("");
    const { error: err } = await supabase.from("study_logs").insert({
      studied_on: date,
      subject: subject.trim(),
      title: title.trim(),
      duration_min: mins,
      notes: notes.trim() || null,
    });
    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }
    setTitle("");
    setMinutes("");
    setNotes("");
    setShowNotes(false);
    load();
  }

  async function remove(id: string) {
    if (!confirm("Delete this entry?")) return;
    const { error: err } = await supabase.from("study_logs").delete().eq("id", id);
    if (err) setError(err.message);
    else load();
  }

  async function logout() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  const days = useMemo(() => {
    const map = new Map<string, Log[]>();
    for (const l of logs) {
      const arr = map.get(l.studied_on) ?? [];
      arr.push(l);
      map.set(l.studied_on, arr);
    }
    return [...map.entries()];
  }, [logs]);

  const mySubjects = useMemo(
    () => [...new Set(logs.filter((l) => l.user_id === me?.id).map((l) => l.subject))],
    [logs, me]
  );

  if (!me) return <p className="p-8 text-graphite">Loading…</p>;

  const friendName =
    logs.find((l) => l.user_id !== me.id)?.profiles?.display_name ?? "Friend";
  const sum = (items: Log[]) => items.reduce((a, i) => a + i.duration_min, 0);

  return (
    <div className="mx-auto max-w-3xl px-5 pb-24">
      <header className="flex items-baseline justify-between py-6">
        <h1 className="text-lg font-semibold tracking-tight">Study Log</h1>
        <div className="flex items-baseline gap-4 text-sm text-graphite">
          <span className="hidden sm:inline">{me.email}</span>
          <button onClick={logout} className="underline underline-offset-4 hover:text-ink">
            Log out
          </button>
        </div>
      </header>

      <form onSubmit={add} className="border-y border-rule py-4">
        <div className="grid gap-2 sm:grid-cols-[10rem_1fr_6rem_auto]">
          <input
            list="subjects"
            aria-label="Subject"
            placeholder="Subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className={field}
          />
          <datalist id="subjects">
            {mySubjects.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
          <input
            aria-label="What did you study"
            placeholder="What did you study?"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={field}
          />
          <input
            type="number"
            min={1}
            max={1440}
            aria-label="Minutes"
            placeholder="Minutes"
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
            className={field}
          />
          <button
            type="submit"
            disabled={saving}
            className="h-10 rounded-md bg-ink px-5 text-sm font-medium text-chalk disabled:opacity-50"
          >
            {saving ? "Saving…" : "Add"}
          </button>
        </div>

        <div className="mt-3 flex items-center gap-4 text-sm text-graphite">
          <input
            type="date"
            aria-label="Date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-md border border-rule bg-white px-2 py-1 text-ink"
          />
          <button
            type="button"
            onClick={() => setShowNotes((v) => !v)}
            className="underline underline-offset-4 hover:text-ink"
          >
            {showNotes ? "Remove notes" : "Add notes"}
          </button>
        </div>

        {showNotes && (
          <textarea
            aria-label="Notes"
            placeholder="What stuck, what didn't, links…"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            className="mt-3 w-full rounded-md border border-rule bg-white px-3 py-2 text-sm outline-none focus:border-ink"
          />
        )}
        {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
      </form>

      {days.length === 0 && (
        <p className="py-16 text-graphite">
          Nothing logged yet. Add your first session in the row above.
        </p>
      )}

      {days.map(([d, items]) => {
        const mine = items.filter((i) => i.user_id === me.id);
        const theirs = items.filter((i) => i.user_id !== me.id);
        return (
          <section key={d} className="mt-10">
            <div className="flex items-baseline justify-between border-b border-ink pb-2">
              <h2 className="font-semibold">{dayLabel(d)}</h2>
              <div className="flex gap-5 text-sm tabular-nums text-graphite">
                {mine.length > 0 && (
                  <span className="flex items-center gap-1.5">
                    <i className="h-2 w-2 rounded-full bg-you" />
                    You {fmt(sum(mine))}
                  </span>
                )}
                {theirs.length > 0 && (
                  <span className="flex items-center gap-1.5">
                    <i className="h-2 w-2 rounded-full bg-friend" />
                    {friendName} {fmt(sum(theirs))}
                  </span>
                )}
              </div>
            </div>

            <ul>
              {items.map((l) => {
                const isMine = l.user_id === me.id;
                return (
                  <li
                    key={l.id}
                    className="group grid grid-cols-[1fr_auto] gap-x-4 border-b border-rule py-3"
                  >
                    <div>
                      <p className="font-medium">{l.title}</p>
                      <div className="flex gap-3 text-sm text-graphite">
                        <span>{l.subject}</span>
                        <span>{isMine ? "You" : l.profiles?.display_name ?? friendName}</span>
                      </div>
                      {l.notes && (
                        <p className="mt-2 max-w-prose whitespace-pre-wrap text-sm leading-relaxed">
                          {l.notes}
                        </p>
                      )}
                    </div>
                    <div className="text-right tabular-nums">
                      <p>{fmt(l.duration_min)}</p>
                      {isMine && (
                        <button
                          onClick={() => remove(l.id)}
                          className="text-xs text-graphite underline underline-offset-4 opacity-0 hover:text-ink focus:opacity-100 group-hover:opacity-100"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                    <div className="col-span-2 mt-3 h-1 rounded-full bg-rule/60">
                      <div
                        className={`h-full rounded-full ${isMine ? "bg-you" : "bg-friend"}`}
                        style={{ width: `${Math.min(100, (l.duration_min / BAR_MAX) * 100)}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}