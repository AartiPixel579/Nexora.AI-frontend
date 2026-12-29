"use client";

/**
 * Being reachable for handed-over chats (backend decisions 0035, 0040): a specialist gets new
 * chats while the dashboard is open, which it shows by checking in every 30 seconds. The
 * Available/Away switch is gone (Aarti, 2026-12-29: unnecessary).
 */
import { useEffect } from "react";

import { api } from "./api";
import { usePermissions } from "./roles";

export const HEARTBEAT_MS = 30_000;

/** Check in now and every 30 seconds, and again when the tab is shown after a while. */
export function useHeartbeat() {
  const can = usePermissions();
  const active = can("answerHandoffs");
  useEffect(() => {
    if (!active) return;
    const beat = () => {
      void api.POST("/v1/auth/me/heartbeat").catch(() => undefined); // a missed beat is fine
    };
    beat();
    const timer = window.setInterval(beat, HEARTBEAT_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") beat();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [active]);
}
