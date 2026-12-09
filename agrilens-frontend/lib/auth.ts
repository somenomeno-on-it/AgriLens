export type AuthRole = "farmer" | "agent" | "admin" | "customer";

export type AgentRegion = { district: string; upazila: string };

export type AuthSessionUser = {
  id: string;
  role: AuthRole;
  email?: string;
  fullName?: string;
  assignedRegions?: string[];
  regions?: AgentRegion[];
};

const TOKEN_KEY = "authToken";
const USER_KEY = "authUser";
const COOKIE_KEY = "authToken";
const SESSION_EVENT = "agrilens:auth-session";

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function readStoredAuthUser() {
  return typeof window === "undefined" ? null : window.localStorage.getItem(USER_KEY);
}

export function subscribeToAuthSession(listener: () => void) {
  window.addEventListener(SESSION_EVENT, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(SESSION_EVENT, listener);
    window.removeEventListener("storage", listener);
  };
}

export function parseAuthUser(raw: string | null): AuthSessionUser | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthSessionUser;
  } catch {
    return null;
  }
}

export function getAuthUser() {
  return parseAuthUser(readStoredAuthUser());
}

export function saveAuthSession(token: string, user: AuthSessionUser) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TOKEN_KEY, token);
  window.localStorage.setItem(USER_KEY, JSON.stringify(user));
  document.cookie = `${COOKIE_KEY}=${encodeURIComponent(token)}; Path=/; Max-Age=${7 * 24 * 60 * 60}; SameSite=Lax`;
  window.dispatchEvent(new Event(SESSION_EVENT));
}

export function clearAuthSession() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
  document.cookie = `${COOKIE_KEY}=; Path=/; Max-Age=0; SameSite=Lax`;
  window.dispatchEvent(new Event(SESSION_EVENT));
}

export function getCurrentUserId() {
  return getAuthUser()?.id || "";
}

export function getAssignedRegions(user: AuthSessionUser | null): AgentRegion[] {
  return user?.regions ?? user?.assignedRegions?.map((upazila) => ({ district: "", upazila })) ?? [];
}

export function getAuthHeaders(extra: Record<string, string> = {}) {
  const token = getAuthToken();
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}
