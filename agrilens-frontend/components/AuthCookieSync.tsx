"use client";

import { useEffect } from "react";
import { getAuthToken, syncAuthCookie } from "@/lib/auth";

/** Keep the proxy cookie aligned with a session that already lives in localStorage. */
export function AuthCookieSync() {
  useEffect(() => {
    const token = getAuthToken();
    if (!token) return;
    const hasCookie = document.cookie.split(";").some((part) => part.trim().startsWith("authToken="));
    if (!hasCookie) syncAuthCookie(token);
  }, []);

  return null;
}
