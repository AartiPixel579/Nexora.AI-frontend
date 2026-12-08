"use client";

import { SETTINGS_EDITORS } from "./api";
import { useAuth } from "./auth";

/** True for owners and admins (the roles the backend lets change settings). */
export function useCanEditSettings(): boolean {
  const { user } = useAuth();
  return user !== null && SETTINGS_EDITORS.includes(user.role);
}
