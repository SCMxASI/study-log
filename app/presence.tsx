"use client";

import { useEffect, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

export default function Presence({ name = "Friend" }: { name?: string }) {
  const [onlineName, setOnlineName] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    let channel: RealtimeChannel | null = null;

    (async () => {
      const { data } = await supabase.auth.getSession();
      const s = data.session;
      if (!s || !alive) return;
      const myId = s.user.id;

      const { data: prof } = await supabase
        .from("profiles")
        .select("display_name")
        .eq("id", myId)
        .single();
      if (!alive) return;

      const ch = supabase.channel("study-log-presence", {
        config: { presence: { key: myId } },
      });
      channel = ch;

      ch.on("presence", { event: "sync" }, () => {
        const state = ch.presenceState<{ name: string }>();
        const others = Object.entries(state).filter(([key]) => key !== myId);
        setOnlineName(others.length ? others[0][1][0]?.name ?? "Friend" : null);
      }).subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await ch.track({ name: prof?.display_name ?? "Friend" });
        }
      });
    })();

    return () => {
      alive = false;
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  const online = onlineName !== null;
  const label = onlineName ?? name;

  return (
    <span
      className="flex items-center gap-2 text-sm text-graphite"
      title={`${label} is ${online ? "online" : "offline"}`}
    >
      <i
        className={`h-2.5 w-2.5 rounded-full ${
          online ? "bg-emerald-500 shadow-[0_0_0_3px_rgb(16_185_129/0.25)]" : "bg-graphite/40"
        }`}
      />
      <span className="hidden sm:inline">
        {label} is {online ? "online" : "offline"}
      </span>
    </span>
  );
}