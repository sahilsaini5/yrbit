import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  cacheLife: {
    // GitHub contribution data: refresh every 6 h, serve stale for up to a day while refreshing.
    github: {
      stale: 300,
      revalidate: 21600,
      expire: 86400,
    },
  },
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
