import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  logging: {
    incomingRequests: {
      ignore: [/^\/auth\/(?:callback|confirm)(?:\?|$)/, /^\/api\/connections\/(?:google|simulated-lms)\/callback(?:\?|$)/],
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
  webpack(config) {
    config.module.rules.push({
      rules: [{
        test: /\.css$/i,
        enforce: "pre",
        use: [{ loader: "@tailwindcss/turbopack", options: { base: process.cwd() } }],
      }],
    });
    return config;
  },
};

export default nextConfig;
