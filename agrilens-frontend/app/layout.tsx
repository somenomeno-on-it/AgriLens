import type { Metadata } from "next";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-700.css";
import "@fontsource/inter/latin-800.css";
import "./globals.css";
import { AuthCookieSync } from "@/components/AuthCookieSync";
import { ConditionalHeader } from "@/components/ConditionalHeader";

export const metadata: Metadata = {
  title: "AgriLens — Bangladesh Agriculture Platform",
  description:
    "AgriLens connects farmers, agents, and customers across Bangladesh. Manage produce listings, track orders, and grow your agriculture business.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        <AuthCookieSync />
        <ConditionalHeader />
        <main className="agri-content">{children}</main>
      </body>
    </html>
  );
}
