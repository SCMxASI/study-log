"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import ProfileMenu from "./profile-menu";
import Presence from "./presence";
import { useFriend } from "./friend";
import { TimerButton, TimerPanel, finishTimer } from "./timer";

type Log = {
  id: string;
  user_id: string;
  studied_on: string;
  subject: string;
  title: string;
  duration_min: number;
  notes: string | null;
};

type Draft = {
  subject: string;
  title: string;
  duration_min: number;
  studied_on: string;
  notes: string | null;
};

const BAR_MAX = 180; // a full bar = 3 hours
const PAGE = 5; // days per "show more"
const QUICK = [15, 30, 45, 60, 90, 120];

const today = () => new Date().toLocaleDateString("en-CA");
const norm = (s: string) => s.trim().toLowerCase();

function addDays(s: string, n: number) {
  const d = new Date(s + "T00:00:00");
  d.setDate(d.getDate() + n);
  return d.toLocaleDateString("en-CA");
}

const fmt = (m: number) => {
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (!h) return `${r}m`;
  return r ? `${h}h ${r}m` : `${h}h`;
};

function dayLabel(d: string) {
  const t = today();
  if (d === t) return "Today";
  if (d === addDays(t, -1)) return "Yesterday";
  return new Date(d + "T00:00:00").toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function weekStart() {
  const d = new Date();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // Monday
  return d.toLocaleDateString("en-CA");
}

function DurationInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const total = parseInt(value, 10) || 0;
  const h = Math.floor(total / 60);
  const m = total % 60;
  const set = (nh: number, nm: number) => {
    const t = Math.min(1440, Math.max(0, nh * 60 + nm));
    onChange(t ? String(t) : "");
  };
  return (
    <div className="grid grid-cols-2 gap-2">
      <div className="relative">
        <input
          type="number"
          min={0}
          max={24}
          inputMode="numeric"
          aria-label="Hours"
          placeholder="0"
          value={total ? h : ""}
          onChange={(e) => set(Math.max(0, parseInt(e.target.value, 10) || 0), m)}
          className="field pr-9"
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-graphite">
          hr
        </span>
      </div>
      <div className="relative">
        <input
          type="number"
          min={0}
          max={59}
          inputMode="numeric"
          aria-label="Minutes"
          placeholder="0"
          value={total ? m : ""}
          onChange={(e) => set(h, Math.max(0, parseInt(e.target.value, 10) || 0))}
          className="field pr-10"
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-graphite">
          min
        </span>
      </div>
    </div>
  );
}

function EditRow({
  log,
  onSave,
  onCancel,
}: {
  log: Log;
  onSave: (v: Draft) => void;
  onCancel: () => void;
}) {
  const [subject, setSubject] = useState(log.subject);
  const [title, setTitle] = useState(log.title);
  const [minutes, setMinutes] = useState(String(log.duration_min));
  const [date, setDate] = useState(log.studied_on);
  const [notes, setNotes] = useState(log.notes ?? "");
  const [err, setErr] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const mins = parseInt(minutes, 10);
    if (!subject.trim() || !title.trim() || !mins || mins < 1) {
      setErr("Fill in subject, topic and time.");
      return;
    }
    if (!date || date > today()) {
      setErr("The date can't be in the future.");
      return;
    }
    onSave({
      subject: subject.trim(),
      title: title.trim(),
      duration_min: mins,
      studied_on: date,
      notes: notes.trim() || null,
    });
  }

  return (
    <form onSubmit={submit} className="col-span-2 space-y-2">
      <div className="grid gap-2 sm:grid-cols-[10rem_1fr_11.5rem]">
        <input aria-label="Subject" maxLength={40} value={subject} onChange={(e) => setSubject(e.target.value)} className="field" />
        <input aria-label="Topic" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} className="field" />
        <DurationInput value={minutes} onChange={setMinutes} />
      </div>
      <input
        type="date"
        aria-label="Date"
        max={today()}
        value={date}
        onChange={(e) => setDate(e.target.value)}
        className="field h-9 w-auto"
      />
      <textarea
        aria-label="Notes"
        placeholder="Notes"
        rows={2}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        className="field"
      />
      {err && <p className="text-sm text-danger">{err}</p>}
      <div className="flex items-center gap-2 text-sm">
        <button type="submit" className="btn btn-accent h-9">
          Save changes
        </button>
        <button type="button" onClick={onCancel} className="ghost">
          Cancel
        </button>
      </div>
    </form>
  );
}

export default function Home() {
  const router = useRouter();
  const friend = useFriend();
  const [me, setMe] = useState<{ id: string; email: string } | null>(null);
  const [logs, setLogs] = useState<Log[]>([]);
  const [subject, setSubject] = useState("");
  const [title, setTitle] = useState("");
  const [minutes, setMinutes] = useState("");
  const [date, setDate] = useState("");
  const [notes, setNotes] = useState("");
  const [showNotes, setShowNotes] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [who, setWho] = useState<"all" | "me" | "friend">("all");
  const [subj, setSubj] = useState("all");
  const [showHistory, setShowHistory] = useState(false);
  const [historyCount, setHistoryCount] = useState(PAGE);

  const load = useCallback(async () => {
    const { data, error: err } = await supabase
      .from("study_logs")
      .select("*")
      .order("studied_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(500);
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

  // live updates
  useEffect(() => {
    if (!me) return;
    const channel = supabase
      .channel("study_logs_live")
      .on("postgres_changes", { event: "*", schema: "public", table: "study_logs" }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [me, load]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!me) return;
    const mins = parseInt(minutes, 10);
    if (!subject.trim() || !title.trim() || !mins || mins < 1) {
      setError("Fill in subject, topic and time.");
      return;
    }
    if (!date) {
      setError("Pick a date.");
      return;
    }
    if (date > today()) {
      setError("You can't log a future date.");
      return;
    }
    const dayTotal = logs
      .filter((l) => l.user_id === me.id && l.studied_on === date)
      .reduce((a, l) => a + l.duration_min, 0);
    if (dayTotal + mins > 1440) {
      setError("That would be more than 24 hours on one day.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    // same person + day + subject + topic => add to the earlier entry
    const existing = logs.find(
      (l) =>
        l.user_id === me.id &&
        l.studied_on === date &&
        norm(l.subject) === norm(subject) &&
        norm(l.title) === norm(title)
    );

    let total = mins;
    let err;
    if (existing) {
      total = Math.min(1440, existing.duration_min + mins);
      const extra = notes.trim();
      const res = await supabase
        .from("study_logs")
        .update({
          duration_min: total,
          notes: extra ? (existing.notes ? `${existing.notes}\n${extra}` : extra) : existing.notes,
        })
        .eq("id", existing.id);
      err = res.error;
    } else {
      const res = await supabase.from("study_logs").insert({
        studied_on: date,
        subject: subject.trim(),
        title: title.trim(),
        duration_min: mins,
        notes: notes.trim() || null,
      });
      err = res.error;
    }

    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }
    setNotice(
      existing
        ? `Added ${fmt(mins)} to your earlier entry. Total: ${fmt(total)}.`
        : `Saved ${fmt(mins)} of ${subject.trim()}.`
    );
    setTimeout(() => setNotice(""), 5000);
    finishTimer();
    setTitle("");
    setMinutes("");
    setNotes("");
    setShowNotes(false);
    load();
  }

  async function saveEdit(id: string, v: Draft) {
    if (v.studied_on > today()) {
      setError("You can't use a future date.");
      return;
    }
    const { error: err } = await supabase.from("study_logs").update(v).eq("id", id);
    if (err) {
      setError(err.message);
      return;
    }
    setEditingId(null);
    load();
  }

  async function remove(id: string) {
    if (!confirm("Delete this entry?")) return;
    const { error: err } = await supabase.from("study_logs").delete().eq("id", id);
    if (err) setError(err.message);
    else load();
  }

  const mySubjects = useMemo(
    () => [...new Set(logs.filter((l) => l.user_id === me?.id).map((l) => l.subject))],
    [logs, me]
  );
  const allSubjects = useMemo(() => [...new Set(logs.map((l) => l.subject))].sort(), [logs]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return logs.filter((l) => {
      if (who === "me" && l.user_id !== me?.id) return false;
      if (who === "friend" && l.user_id === me?.id) return false;
      if (subj !== "all" && l.subject !== subj) return false;
      if (needle && !`${l.title} ${l.subject} ${l.notes ?? ""}`.toLowerCase().includes(needle))
        return false;
      return true;
    });
  }, [logs, q, who, subj, me]);

  const days = useMemo(() => {
    const map = new Map<string, Log[]>();
    for (const l of filtered) {
      const arr = map.get(l.studied_on) ?? [];
      arr.push(l);
      map.set(l.studied_on, arr);
    }
    return [...map.entries()];
  }, [filtered]);

  if (!me) return <p className="p-8 text-graphite">Loading…</p>;

  const friendName = friend.name;
  const sum = (items: Log[]) => items.reduce((a, i) => a + i.duration_min, 0);

  const ws = weekStart();
  const week = logs.filter((l) => l.studied_on >= ws);
  const myWeek = sum(week.filter((l) => l.user_id === me.id));
  const theirWeek = sum(week.filter((l) => l.user_id !== me.id));
  const weekMax = Math.max(myWeek, theirWeek, 1);

  const t = today();
  const y = addDays(t, -1);
  const filtering = q.trim() !== "" || who !== "all" || subj !== "all";
  const current = days.filter(([d]) => d >= t);
  const past = days.filter(([d]) => d < t);

  const renderDay = (d: string, items: Log[]) => {
    const mine = items.filter((i) => i.user_id === me.id);
    const theirs = items.filter((i) => i.user_id !== me.id);
    return (
      <section key={d} className="mt-8">
        <div className="mb-2 flex items-baseline justify-between px-1">
          <h2 className="font-semibold">{dayLabel(d)}</h2>
          <div className="flex gap-4 text-sm tabular-nums text-graphite">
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

        <ul className="card divide-y divide-rule overflow-hidden">
          {items.map((l) => {
            const isMine = l.user_id === me.id;
            return (
              <li
                key={l.id}
                className="group grid grid-cols-[1fr_auto] gap-x-4 px-5 py-4 hover:bg-chalk/50"
              >
                {editingId === l.id ? (
                  <EditRow
                    log={l}
                    onSave={(v) => saveEdit(l.id, v)}
                    onCancel={() => setEditingId(null)}
                  />
                ) : (
                  <>
                    <div>
                      <p className="font-medium">{l.title}</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-graphite">
                        <span className="chip">{l.subject}</span>
                        <span className="flex items-center gap-1.5">
                          <i
                            className={`h-1.5 w-1.5 rounded-full ${isMine ? "bg-you" : "bg-friend"}`}
                          />
                          {isMine ? "You" : friendName}
                        </span>
                      </div>
                      {l.notes && (
                        <p className="mt-3 max-w-prose whitespace-pre-wrap text-sm leading-relaxed text-graphite">
                          {l.notes}
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="font-medium tabular-nums">{fmt(l.duration_min)}</p>
                      {isMine && (
                        <div className="-mr-2 mt-1 flex justify-end text-xs opacity-0 focus-within:opacity-100 group-hover:opacity-100 [@media(pointer:coarse)]:opacity-100">
                          <button onClick={() => setEditingId(l.id)} className="ghost">
                            Edit
                          </button>
                          <button onClick={() => remove(l.id)} className="ghost hover:text-danger">
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="col-span-2 mt-3 h-1.5 rounded-full bg-chalk">
                      <div
                        className={`h-full rounded-full ${isMine ? "bg-you" : "bg-friend"}`}
                        style={{ width: `${Math.min(100, (l.duration_min / BAR_MAX) * 100)}%` }}
                      />
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    );
  };

  return (
    <>
      <TimerPanel onStop={(m) => setMinutes(String(m))} />

      <div className="mx-auto max-w-3xl px-5 pb-24">
        <header className="sticky top-0 z-10 -mx-5 flex items-center justify-between gap-3 bg-chalk/80 px-5 py-4 backdrop-blur">
          <h1 className="shrink-0 text-lg font-semibold tracking-tight">Study Log</h1>
          <div className="flex min-w-0 items-center gap-3">
            <Presence />
            <ProfileMenu current="feed" />
          </div>
        </header>

        <form id="log-form" onSubmit={add} className="card mt-2 scroll-mt-20 p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="font-medium">Log a session</p>
            <TimerButton />
          </div>

          <div className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[10rem_1fr_11.5rem_auto]">
            <input
              list="subjects"
              aria-label="Subject"
              placeholder="Subject"
              maxLength={40}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="field col-span-2 sm:col-span-1"
            />
            <datalist id="subjects">
              {mySubjects.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
            <input
              aria-label="What did you study"
              placeholder="What did you study?"
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="field col-span-2 sm:col-span-1"
            />
            <DurationInput value={minutes} onChange={setMinutes} />
            <button type="submit" disabled={saving} className="btn btn-accent">
              {saving ? "Saving…" : "Add"}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowMore((v) => !v)}
            aria-expanded={showMore}
            className="ghost -ml-2.5 mt-2 text-sm sm:hidden"
          >
            {showMore
              ? "Fewer options"
              : `Date, quick times, notes${date && date !== t ? " (date changed)" : ""}`}
          </button>

          <div className={`${showMore ? "block" : "hidden"} sm:block`}>
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible">
              <span className="mr-1 hidden self-center text-sm text-graphite sm:inline">Quick</span>
              {QUICK.map((qm) => (
                <button
                  key={qm}
                  type="button"
                  aria-pressed={parseInt(minutes, 10) === qm}
                  onClick={() => setMinutes(String(qm))}
                  className="pill shrink-0 whitespace-nowrap"
                >
                  {fmt(qm)}
                </button>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="mr-1 hidden text-sm text-graphite sm:inline">Date</span>
              <button type="button" aria-pressed={date === t} onClick={() => setDate(t)} className="pill">
                Today
              </button>
              <button type="button" aria-pressed={date === y} onClick={() => setDate(y)} className="pill">
                Yesterday
              </button>
              <input
                type="date"
                aria-label="Date"
                max={t}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="field h-9 w-auto"
              />
              <button type="button" onClick={() => setShowNotes((v) => !v)} className="ghost ml-auto text-sm">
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
                className="field mt-3"
              />
            )}
          </div>

          {notice && <p className="mt-3 text-sm text-graphite">{notice}</p>}
          {error && <p className="mt-3 text-sm text-danger">{error}</p>}
        </form>

        <section className="card mt-6 p-5">
          <h2 className="mb-4 font-medium">This week</h2>
          <div className="space-y-3">
            {[
              { name: "You", v: myWeek, c: "bg-you" },
              { name: friendName, v: theirWeek, c: "bg-friend" },
            ].map((r, i) => (
              <div key={i} className="grid grid-cols-[5rem_1fr_4.5rem] items-center gap-3 text-sm">
                <span className="truncate text-graphite">{r.name}</span>
                <div className="h-2.5 rounded-full bg-chalk">
                  <div
                    className={`h-full rounded-full transition-[width] duration-500 ${r.c}`}
                    style={{ width: `${(r.v / weekMax) * 100}%` }}
                  />
                </div>
                <span className="text-right font-medium tabular-nums">{fmt(r.v)}</span>
              </div>
            ))}
          </div>
        </section>

        <div className="mt-8 flex flex-wrap items-center gap-2">
          <input
            type="search"
            aria-label="Search entries"
            placeholder="Search entries"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="field field-solid w-56"
          />
          <select
            aria-label="Subject filter"
            value={subj}
            onChange={(e) => setSubj(e.target.value)}
            className="field field-solid w-auto"
          >
            <option value="all">All subjects</option>
            {allSubjects.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <div className="flex h-11 items-center rounded-full border border-rule bg-surface p-1 text-sm">
            {(["all", "me", "friend"] as const).map((w) => (
              <button
                key={w}
                onClick={() => setWho(w)}
                className={`max-w-[8rem] truncate rounded-full px-3.5 py-1.5 ${
                  who === w ? "bg-ink text-chalk" : "text-graphite hover:text-ink"
                }`}
              >
                {w === "all" ? "Everyone" : w === "me" ? "You" : friendName}
              </button>
            ))}
          </div>
        </div>

        {logs.length === 0 && (
          <p className="card mt-6 p-10 text-center text-graphite">
            Nothing logged yet. Add your first session above.
          </p>
        )}

        {filtering ? (
          <>
            {days.length === 0 && (
              <p className="card mt-6 p-10 text-center text-graphite">
                No entries match these filters.
              </p>
            )}
            {days.map(([d, items]) => renderDay(d, items))}
          </>
        ) : (
          <>
            {logs.length > 0 && current.length === 0 && (
              <p className="card mt-6 p-8 text-center text-graphite">Nothing logged today yet.</p>
            )}
            {current.map(([d, items]) => renderDay(d, items))}

            {past.length > 0 && (
              <section className="mt-8">
                <button
                  onClick={() => setShowHistory((v) => !v)}
                  aria-expanded={showHistory}
                  className="card flex w-full items-center justify-between px-5 py-4 text-left"
                >
                  <span className="font-medium">History</span>
                  <span className="text-sm text-graphite">
                    {past.length} {past.length === 1 ? "day" : "days"},{" "}
                    {showHistory ? "hide" : "show"}
                  </span>
                </button>

                {showHistory && (
                  <>
                    {past.slice(0, historyCount).map(([d, items]) => renderDay(d, items))}
                    {historyCount < past.length && (
                      <button
                        onClick={() => setHistoryCount((c) => c + PAGE)}
                        className="btn btn-outline mt-6 w-full"
                      >
                        Show {Math.min(PAGE, past.length - historyCount)} more{" "}
                        {past.length - historyCount === 1 ? "day" : "days"}
                      </button>
                    )}
                  </>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </>
  );
}