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

export function workspacePath(role: AuthRole) {
  if (role === "admin") return "/admin/dashboard";
  if (role === "agent") return "/agent/dashboard";
  if (role === "customer") return "/customer/profile";
  return "/farmer";
}

const ROLE_PREFIXES: Record<AuthRole, string[]> = {
  farmer: ["/farmer", "/produce"],
  customer: ["/customer"],
  agent: ["/agent"],
  admin: ["/admin"],
};

const SHARED_PREFIXES = ["/notifications", "/marketplace", "/guest"];

export function safeNextPath(role: string | null | undefined, nextPath: string | null) {
  const known: AuthRole = role && role in ROLE_PREFIXES ? role as AuthRole : "farmer";
  if (!nextPath?.startsWith("/") || /^\/[\/\\]/.test(nextPath)) return workspacePath(known);
  const path = nextPath.split(/[?#]/)[0];
  const allowed = [...ROLE_PREFIXES[known], ...SHARED_PREFIXES];
  const ok = allowed.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
  return ok ? nextPath : workspacePath(known);
}

export function syncAuthCookie(token: string) {
  if (typeof document === "undefined") return;
  document.cookie = `${COOKIE_KEY}=${encodeURIComponent(token)}; Path=/; Max-Age=${7 * 24 * 60 * 60}; SameSite=Lax`;
}

export function saveAuthSession(token: string, user: AuthSessionUser) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TOKEN_KEY, token);
  window.localStorage.setItem(USER_KEY, JSON.stringify(user));
  syncAuthCookie(token);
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
