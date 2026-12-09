import type { NextConfig } from "next";

function getNetlifyApiOrigin() {
  const value = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  const url = value ? URL.parse(value) : null;
  if (
    !url || url.protocol !== "https:" || url.username || url.password ||
    url.pathname !== "/" || url.search || url.hash ||
    ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
  ) {
    throw new Error("Set NEXT_PUBLIC_API_BASE_URL to the public HTTPS origin of the AgriLens API in Netlify.");
  }
  return url.origin;
}

const nextConfig: NextConfig = process.env.NETLIFY === "true"
  ? { env: { NEXT_PUBLIC_API_BASE_URL: getNetlifyApiOrigin() } }
  : {};

export default nextConfig;
