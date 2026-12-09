"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3, Bell, LayoutDashboard, MessageSquareWarning, Package,
  ShoppingBag, Sprout, UserCircle2,
} from "lucide-react";
import { NotificationBell } from "@/components/NotificationBell";
import { useAuthSession } from "@/hooks/useAuthSession";

const farmerLinks = [
  { label: "Dashboard", href: "/farmer", icon: LayoutDashboard, exact: true },
  { label: "My Listings", href: "/produce", icon: Package },
  { label: "Order Inbox", href: "/farmer/orders", icon: ShoppingBag },
  { label: "Analytics", href: "/farmer/analytics", icon: BarChart3 },
  { label: "Complaints", href: "/farmer/complaints", icon: MessageSquareWarning },
  { label: "Notifications", href: "/notifications", icon: Bell },
];

const customerLinks = [
  { label: "My Profile", href: "/customer/profile", icon: UserCircle2 },
  { label: "Marketplace", href: "/customer/marketplace", icon: ShoppingBag },
  { label: "My Orders", href: "/customer/orders", icon: Package },
  { label: "Notifications", href: "/notifications", icon: Bell },
];

export function ConditionalHeader() {
  const pathname = usePathname();
  const { user } = useAuthSession();
  const role = user?.role;

  const onPortalRoute = ["/admin", "/agent"].some((prefix) =>
    pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  if (pathname === "/" || pathname === "/login" || pathname === "/signup" || onPortalRoute) return null;

  if (role === "farmer" || role === "customer") {
    const isFarmer = role === "farmer";
    const items = isFarmer ? farmerLinks : customerLinks;

    return (
      <aside className="agri-admin-sidebar agri-role-sidepanel">
        <div className="agri-portal-brand">
          <Link className="agri-nav-brand" href={items[0].href}>
            <Sprout size={20} aria-hidden="true" /> AgriLens
          </Link>
          <NotificationBell />
        </div>

        <nav aria-label={isFarmer ? "Farmer navigation" : "Customer navigation"} className="agri-portal-nav">
          {items.map(({ label, href, icon: Icon, ...options }) => {
            const exact = "exact" in options && options.exact;
            const active = pathname === href || (!exact && pathname.startsWith(`${href}/`));
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`agri-admin-nav-link ${active ? "agri-admin-nav-link-active" : ""}`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {label}
              </Link>
            );
          })}
        </nav>
      </aside>
    );
  }

  const links = [
    { href: "/guest/map", label: "Public Map" },
    { href: "/marketplace", label: "Marketplace" },
    ...(role === "admin"
      ? [{ href: "/admin/dashboard", label: "Dashboard" }]
      : role === "agent"
        ? [{ href: "/agent/dashboard", label: "Dashboard" }]
        : [{ href: "/login", label: "Log in" }]),
  ];

  return (
    <header className="agri-nav">
      <div className="agri-nav-inner">
        <Link href="/" className="agri-nav-brand">
          <Sprout size={20} aria-hidden="true" /> AgriLens
        </Link>
        <nav aria-label="Public navigation" className="agri-public-links">
          {links.map(({ href, label }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`agri-nav-link ${active ? "agri-nav-link-active" : ""}`}
              >
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
