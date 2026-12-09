"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { workspacePath } from "@/lib/auth";
import { useAuthSession } from "@/hooks/useAuthSession";

export default function FarmerRoute({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { ready, user } = useAuthSession();
  const allowed = user?.role === "farmer";

  useEffect(() => {
    if (!ready || allowed) return;
    router.replace(user ? workspacePath(user.role) : "/login");
  }, [allowed, ready, router, user]);

  if (!ready || !allowed) return null;
  return <>{children}</>;
}
