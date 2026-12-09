"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import AdminRoute from "@/components/AdminRoute";
import {
  LayoutDashboard,
  Users,
  Package,
  MessageSquareWarning,
  Megaphone,
  MapPin,
  BarChart3,
} from "lucide-react";
import LogoutButton from "@/components/LogoutButton";
import { NotificationBell } from "@/components/NotificationBell";

const navItems = [
  { label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
  { label: "Users", href: "/admin/users", icon: Users },

  { label: "Agent regions", href: "/admin/agents/assign", icon: MapPin },
  { label: "Agent performance", href: "/admin/agents/performance", icon: BarChart3 },
  { label: "Listings", href: "/admin/listings", icon: Package },
  { label: "Complaints", href: "/admin/complaints", icon: MessageSquareWarning },
  { label: "Moderation queue", href: "/admin/moderation", icon: Package },
  { label: "Mod log", href: "/admin/moderation/log", icon: Package },
  { label: "Announcements", href: "/admin/announcements", icon: Megaphone },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const activeHref = navItems
    .filter(({ href }) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <AdminRoute>
      <div className="agri-admin-shell">
        {/* ── Sidebar ── */}
        <aside className="agri-admin-sidebar">
          <div className="agri-portal-brand">
            <span className="text-xs font-semibold uppercase tracking-widest text-emerald-100/80">
              Admin Panel
            </span>
            <p className="mt-0.5 text-lg font-bold text-white leading-tight">
              AgriLens
            </p>
          </div>

          <nav className="agri-portal-nav" aria-label="Admin navigation">
            {navItems.map(({ label, href, icon: Icon }) => {
              const isActive = activeHref === href;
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

        </aside>

        {/* ── Main content ── */}
        <div className="min-w-0">
          <header className="agri-admin-topbar">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
              {navItems.find((n) => activeHref === n.href)?.label ?? "Admin"}
            </h2>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-medium text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Admin
              </span>
              <NotificationBell />
              <LogoutButton />
            </div>
          </header>
          <div className="agri-admin-page">{children}</div>
        </div>
      </div>
    </AdminRoute>
  );
}
