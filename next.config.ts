import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pdfkit"],
  outputFileTracingIncludes: {
    "/api/portfolios/*/export": ["./node_modules/@expo-google-fonts/nanum-gothic/*/*.ttf"],
    "/api/activities/export": ["./node_modules/@expo-google-fonts/nanum-gothic/*/*.ttf"],
  },
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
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
