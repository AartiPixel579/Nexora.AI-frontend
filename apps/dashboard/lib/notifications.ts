/**
 * The notification bell (backend decision 0028): things to do for approvers and news about
 * your own sources and requests. Asked again every minute.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "./api";
import { unwrap } from "./errors";

export const NOTIFICATIONS_KEY = ["notifications"] as const;
export const NOTIFICATIONS_EVERY_MS = 60_000;

export function useNotifications() {
  return useQuery({
    queryKey: NOTIFICATIONS_KEY,
    queryFn: async () => unwrap(await api.GET("/v1/notifications")),
    refetchInterval: NOTIFICATIONS_EVERY_MS,
  });
}

/** Mark all news as read; things to do stay until someone handles them. */
export function useMarkNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => unwrap(await api.POST("/v1/notifications/read")),
    onSettled: () => queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY }),
  });
}
