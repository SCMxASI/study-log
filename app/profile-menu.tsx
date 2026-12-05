"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { resetFriend, saveNickname, useFriend } from "./friend";

function subscribeTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  return () => observer.disconnect();
}

const base =
  "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm focus-visible:outline-none disabled:opacity-50";
const item = `${base} hover:bg-chalk focus-visible:bg-chalk`;
const danger = `${base} text-danger hover:bg-danger/10 focus-visible:bg-danger/10`;

const ICONS = {
  feed: "M4 6h16M4 12h16M4 18h10",
  stats: "M5 20V10m7 10V4m7 16v-7",
  download: "M12 4v11m0 0l-4-4m4 4l4-4M5 20h14",
  moon: "M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z",
  sun: "M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6l1.4 1.4m10 10l1.4 1.4M5.6 18.4l1.4-1.4m10-10l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
  logout: "M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5M15 8l4 4-4 4M19 12H9",
  pencil: "M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4zM13.5 6.5l4 4",
};

function Icon({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d={d} />
    </svg>
  );
}

// quote every cell; neutralise spreadsheet formulas
const cell = (v: unknown) => {
  let s = String(v ?? "");
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
};

export default function ProfileMenu({ current }: { current: "feed" | "stats" }) {
  const router = useRouter();
  const friend = useFriend();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [exporting, setExporting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [nick, setNick] = useState("");
  const [nickErr, setNickErr] = useState("");
  const [nickSaving, setNickSaving] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const pointer = useRef("");

  const dark = useSyncExternalStore(
    subscribeTheme,
    () => document.documentElement.classList.contains("dark"),
    () => false
  );

  function close() {
    setOpen(false);
    setEditing(false);
    setNickErr("");
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? ""));
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) {
        setOpen(false);
        setEditing(false);
        setNickErr("");
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setEditing(false);
        setNickErr("");
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function toggleTheme() {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("theme", next ? "dark" : "light");
    } catch {}
  }

  async function submitNick(e: React.FormEvent) {
    e.preventDefault();
    setNickSaving(true);
    setNickErr("");
    const err = await saveNickname(nick);
    setNickSaving(false);
    if (err) setNickErr(err);
    else setEditing(false);
  }

  async function clearNick() {
    setNickSaving(true);
    setNickErr("");
    const err = await saveNickname("");
    setNickSaving(false);
    if (err) setNickErr(err);
    else {
      setNick("");
      setEditing(false);
    }
  }

  async function exportCsv() {
    setExporting(true);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const uid = sess.session?.user.id;
      if (!uid) return;

      const rows: Record<string, unknown>[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await supabase
          .from("study_logs")
          .select("studied_on, subject, title, duration_min, notes")
          .eq("user_id", uid)
          .order("studied_on", { ascending: true })
          .order("created_at", { ascending: true })
          .range(from, from + 999);
        if (error || !data) break;
        rows.push(...data);
        if (data.length < 1000) break;
      }

      const lines = [["date", "subject", "topic", "minutes", "notes"].join(",")];
      for (const r of rows) {
        lines.push(
          [r.studied_on, r.subject, r.title, r.duration_min, r.notes].map(cell).join(",")
        );
      }
      const blob = new Blob(["\ufeff" + lines.join("\r\n")], {
        type: "text/csv;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `study-log-${new Date().toLocaleDateString("en-CA")}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
      close();
    }
  }

  async function logout() {
    resetFriend();
    await supabase.auth.signOut();
    router.replace("/login");
  }

  return (
    <div
      ref={wrap}
      className="relative"
      onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && !editing && setOpen(false)}
    >
      <button
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        onPointerDown={(e) => (pointer.current = e.pointerType)}
        onClick={(e) =>
          setOpen((o) => (e.detail > 0 && pointer.current === "mouse" ? true : !o))
        }
        className="grid h-9 w-9 place-items-center rounded-full bg-you text-sm font-semibold text-chalk shadow-sm transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-you"
      >
        {email[0]?.toUpperCase() ?? ""}
      </button>

      {open && (
        <div role="menu" className="rise absolute right-0 top-full z-20 w-64 pt-2">
          <div className="card p-1.5 shadow-lg">
            <p className="truncate px-3 py-2 text-xs text-graphite">{email}</p>
            <div className="my-1 h-px bg-rule" />
            {current !== "feed" && (
              <Link href="/" role="menuitem" className={item}>
                <Icon d={ICONS.feed} /> Feed
              </Link>
            )}
            {current !== "stats" && (
              <Link href="/stats" role="menuitem" className={item}>
                <Icon d={ICONS.stats} /> Stats
              </Link>
            )}

            {friend.id &&
              (editing ? (
                <form onSubmit={submitNick} className="px-2 py-2">
                  <label htmlFor="nick" className="mb-1.5 block text-xs text-graphite">
                    What do you call {friend.displayName || "them"}?
                  </label>
                  <input
                    id="nick"
                    autoFocus
                    value={nick}
                    onChange={(e) => setNick(e.target.value)}
                    maxLength={24}
                    placeholder={friend.displayName || "Nickname"}
                    className="field h-10"
                  />
                  {nickErr && <p className="mt-1.5 text-xs text-danger">{nickErr}</p>}
                  <div className="mt-2 flex gap-2">
                    <button type="submit" disabled={nickSaving} className="btn btn-accent h-9 flex-1 px-3">
                      {nickSaving ? "Saving…" : "Save"}
                    </button>
                    {friend.nickname && (
                      <button
                        type="button"
                        onClick={clearNick}
                        disabled={nickSaving}
                        className="btn btn-outline h-9 px-3"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <p className="mt-2 text-xs text-graphite">Only you see this nickname.</p>
                </form>
              ) : (
                <button
                  role="menuitem"
                  onClick={() => {
                    setNick(friend.nickname);
                    setEditing(true);
                  }}
                  className={item}
                >
                  <Icon d={ICONS.pencil} />
                  <span className="truncate">Nickname for {friend.name}</span>
                </button>
              ))}

            <button role="menuitem" onClick={exportCsv} disabled={exporting} className={item}>
              <Icon d={ICONS.download} /> {exporting ? "Exporting…" : "Export my logs (CSV)"}
            </button>
            <div className="my-1 h-px bg-rule" />
            <button role="menuitem" onClick={toggleTheme} className={item}>
              <Icon d={dark ? ICONS.sun : ICONS.moon} /> {dark ? "Light mode" : "Dark mode"}
            </button>
            <button role="menuitem" onClick={logout} className={danger}>
              <Icon d={ICONS.logout} /> Log out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}