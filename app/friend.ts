"use client";

import { useEffect, useSyncExternalStore } from "react";
import { supabase } from "@/lib/supabase";

export type Friend = {
  loaded: boolean;
  meId: string | null;
  id: string | null;
  displayName: string;
  nickname: string;
  name: string;
};

const EMPTY: Friend = {
  loaded: false,
  meId: null,
  id: null,
  displayName: "",
  nickname: "",
  name: "Friend",
};

let state: Friend = EMPTY;
let started = false;
const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function set(next: Partial<Friend>) {
  const merged = { ...state, ...next };
  merged.name = merged.nickname || merged.displayName || "Friend";
  state = merged;
  listeners.forEach((l) => l());
}

async function load() {
  const { data } = await supabase.auth.getSession();
  const me = data.session?.user.id;
  if (!me) {
    started = false;
    return;
  }
  const { data: profs } = await supabase.from("profiles").select("id, display_name");
  const other = (profs ?? []).find((p: { id: string; display_name: string }) => p.id !== me);
  let nickname = "";
  if (other) {
    const { data: n } = await supabase
      .from("nicknames")
      .select("nickname")
      .eq("owner_id", me)
      .eq("target_id", other.id)
      .maybeSingle();
    nickname = n?.nickname ?? "";
  }
  set({
    loaded: true,
    meId: me,
    id: other?.id ?? null,
    displayName: other?.display_name ?? "",
    nickname,
  });
}

export function resetFriend() {
  state = EMPTY;
  started = false;
  listeners.forEach((l) => l());
}

export async function saveNickname(raw: string): Promise<string | null> {
  const nick = raw.trim().slice(0, 24);
  if (!state.meId || !state.id) return "Your friend's profile isn't available yet.";
  if (!nick) {
    const { error } = await supabase
      .from("nicknames")
      .delete()
      .eq("owner_id", state.meId)
      .eq("target_id", state.id);
    if (error) return error.message;
  } else {
    const { error } = await supabase
      .from("nicknames")
      .upsert({ owner_id: state.meId, target_id: state.id, nickname: nick });
    if (error) return error.message;
  }
  set({ nickname: nick });
  return null;
}

export function useFriend(): Friend {
  const f = useSyncExternalStore(subscribe, () => state, () => EMPTY);
  useEffect(() => {
    if (!started) {
      started = true;
      load();
    }
  }, []);
  return f;
}