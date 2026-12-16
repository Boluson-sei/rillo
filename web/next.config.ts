import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Shops live at /@handle.
  async rewrites() {
    return [{ source: "/@:handle", destination: "/s/:handle" }];
  },
};

export default nextConfig;
