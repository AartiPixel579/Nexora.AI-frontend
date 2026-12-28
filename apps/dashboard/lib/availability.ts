"use client";

/**
 * "Available" for handed-over chats (backend decision 0035): a specialist gets new chats
 * only while the switch is on AND the dashboard checked in within the last 2 minutes. The
 * dashboard checks in every 30 seconds while it is open (owners and Handoff specialists).
 */
import { useMutation } from "@tanstack/react-query";
import { useEffect } from "react";

import { api } from "./api";
import { useAuth } from "./auth";
import { unwrap } from "./errors";
import { usePermissions } from "./roles";

export const HEARTBEAT_MS = 30_000;

export function useSetAvailable() {
  const { updateUser } = useAuth();
  return useMutation({
    mutationFn: async (available: boolean) =>
      unwrap(await api.PUT("/v1/auth/me/availability", { body: { available } })),
    onSuccess: (me) => updateUser(me),
  });
}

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
