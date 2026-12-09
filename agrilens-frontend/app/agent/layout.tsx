"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ClipboardList,
  MapPin
} from "lucide-react";
import LogoutButton from "@/components/LogoutButton";
import { useEffect } from "react";
import { getAssignedRegions } from "@/lib/auth";
import { useAuthSession } from "@/hooks/useAuthSession";

const navItems = [
  { label: "Dashboard", href: "/agent/dashboard", icon: LayoutDashboard },
  { label: "Pending Queue", href: "/agent/queue", icon: ClipboardList },
];

export default function AgentLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { ready, user } = useAuthSession();
  const allowed = user?.role === "agent";

  useEffect(() => {
    if (ready && !allowed) router.replace("/login");
  }, [allowed, ready, router]);

  if (!ready || !allowed) return null;
  const regions = getAssignedRegions(user);

  return (
    <div className="agri-admin-shell">
      {/* ── Sidebar ── */}
      <aside className="agri-admin-sidebar">
        <div className="agri-portal-brand">
          <span className="text-xs font-semibold uppercase tracking-widest text-emerald-100/80">
            Agent Portal
          </span>
          <p className="mt-0.5 text-lg font-bold text-white leading-tight">
            AgriLens
          </p>
        </div>

        <nav className="agri-portal-nav" aria-label="Agent navigation">
          {navItems.map(({ label, href, icon: Icon }) => {
            const isActive = pathname === href || (href === "/agent/queue" && pathname.startsWith("/agent/verify/"));
            return (
              <Link
                key={href}
                href={href}
                aria-current={isActive ? "page" : undefined}
                className={`agri-admin-nav-link ${isActive ? "agri-admin-nav-link-active" : ""}`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden px-6 py-4 border-t border-white/10 md:block">
          {regions.length > 0 && (
            <div className="space-y-1 mb-4">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-100/60">
                Assigned Regions
              </span>
              {regions.map((r) => (
                <div key={`${r.district}/${r.upazila}`} className="text-xs text-emerald-100 flex items-center gap-1.5">
                  <MapPin className="h-3 w-3" />
                  <span className="capitalize">{[r.upazila, r.district].filter(Boolean).join(", ")}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>

      {/* ── Main content ── */}
      <div className="min-w-0">
        <header className="agri-admin-topbar">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
            {navItems.find((n) => pathname.startsWith(n.href))?.label ?? "Agent Panel"}
          </h2>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-100 px-3 py-1 text-xs font-medium text-cyan-700">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-500 animate-pulse" />
              Field Agent
            </span>
            <LogoutButton />
          </div>
        </header>
        <div className="agri-admin-page">{children}</div>
      </div>
    </div>
  );
}
