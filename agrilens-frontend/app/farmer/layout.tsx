"use client";

import FarmerRoute from "@/components/FarmerRoute";

export default function FarmerLayout({ children }: { children: React.ReactNode }) {
  return <FarmerRoute>{children}</FarmerRoute>;
}
