import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Live data everywhere (counts, skips, bills) — no build-time caching.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
