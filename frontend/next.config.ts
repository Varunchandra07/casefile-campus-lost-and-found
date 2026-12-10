import type { NextConfig } from "next";

// Netlify's OpenNext adapter supplies its own server output. Keep standalone
// output for the existing Cloud Run container build.
const nextConfig: NextConfig =
  process.env.NETLIFY === "true" ? {} : { output: "standalone" };

export default nextConfig;
