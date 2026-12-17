import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: process.env.YUUPZ_NEXT_DIST_DIR?.trim() || ".next",
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
        condition: {
          not: {
            path: /\.module\.css$/,
          },
        },
      },
    },
  },
};

export default nextConfig;
