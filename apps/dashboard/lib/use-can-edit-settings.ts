"use client";

import { usePermissions } from "./roles";

/** True for owners and admins (the roles the backend lets change settings). */
export function useCanEditSettings(): boolean {
  return usePermissions()("editSettings");
}
