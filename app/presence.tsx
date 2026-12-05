"use client";

import { useEffect, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { useFriend } from "./friend";

export default function Presence() {
  const { name } = useFriend();
  const [online, setOnline] = useState(false);

  useEffect(() => {
    let alive = true;
    let channel: RealtimeChannel | null = null;

    (async () => {
      const { data } = await supabase.auth.getSession();
      const s = data.session;
      if (!s || !alive) return;
      const myId = s.user.id;

      const ch = supabase.channel("study-log-presence", {
        config: { presence: { key: myId } },
      });
      channel = ch;

      ch.on("presence", { event: "sync" }, () => {
        const others = Object.keys(ch.presenceState()).filter((k) => k !== myId);
        setOnline(others.length > 0);
      }).subscribe(async (status) => {
        if (status === "SUBSCRIBED") await ch.track({ at: Date.now() });
      });
    })();

    return () => {
      alive = false;
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  return (
    <span
      className={`flex min-w-0 items-center gap-2 text-sm ${online ? "text-ink" : "text-graphite"}`}
      title={`${name} is ${online ? "online" : "offline"}`}
    >
      <i
        className={`h-2.5 w-2.5 shrink-0 rounded-full ${
          online ? "bg-emerald-500 shadow-[0_0_0_3px_rgb(16_185_129/0.25)]" : "bg-graphite/40"
        }`}
      />
      <span className="max-w-[6.5rem] truncate sm:max-w-[12rem]">
        {name}
        <span className="hidden sm:inline"> is {online ? "online" : "offline"}</span>
      </span>
    </span>
  );
}