import { useSyncExternalStore } from "react";
import { parseAuthUser, readStoredAuthUser, subscribeToAuthSession } from "@/lib/auth";

export function useAuthSession() {
  const storedUser = useSyncExternalStore(subscribeToAuthSession, readStoredAuthUser, () => undefined);
  return {
    ready: storedUser !== undefined,
    user: parseAuthUser(storedUser ?? null),
  };
}
