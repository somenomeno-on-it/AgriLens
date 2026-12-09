"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useAuthSession } from "@/hooks/useAuthSession";
import type { AuthRole } from "@/lib/auth";

const accountRoutes: Record<AuthRole, string> = {
  admin: "/admin/dashboard",
  agent: "/agent/dashboard",
  customer: "/customer/profile",
  farmer: "/farmer",
};

export function LandingAccountLink({ className, signup = false }: {
  className?: string;
  signup?: boolean;
}) {
  const { user } = useAuthSession();
  const account = user && accountRoutes[user.role];

  return (
    <Link href={account || (signup ? "/signup" : "/login")} className={className}>
      {account ? "My workspace" : signup ? "Create an account" : "Sign in"}
      {signup && <ArrowRight size={17} aria-hidden="true" />}
    </Link>
  );
}
