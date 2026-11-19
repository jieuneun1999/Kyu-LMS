import type { NextConfig } from "next";
import { isSupabasePublicKey } from "./src/lib/supabase/public-key";
import { parseAssetOrigin } from "./src/lib/asset-origin";

const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const serverKey = process.env.SUPABASE_SECRET_KEY;
if (publicKey && (!isSupabasePublicKey(publicKey) || publicKey === serverKey)) {
  throw new Error("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY requires a Supabase publishable or legacy anon key.");
}

const nextConfig: NextConfig = {
  distDir: process.env.KYU_BUILD_TARGET === "stage3-teaching" ? ".next-stage3/teaching"
    : process.env.KYU_BUILD_TARGET === "stage3-canonical" ? ".next-stage3/canonical"
    : process.env.KYU_BUILD_TARGET === "stage3-local" ? ".next-stage3"
    : process.env.KYU_BUILD_TARGET === "stage1-local" ? ".next-stage1"
    : process.env.KYU_BUILD_TARGET === "catalogue-local" ? ".next-catalogue"
    : process.env.KYU_BUILD_TARGET === "cf-local" ? ".next-cf" : ".next",
  assetPrefix: parseAssetOrigin(process.env.KYU_ASSET_ORIGIN),
  crossOrigin: "anonymous",
  output: "standalone",
  poweredByHeader: false,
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
    config.module.rules.push({
      resourceQuery: /kyu-pdf-worker/,
      type: "asset/resource",
      generator: { filename: "static/media/pdf-worker.[contenthash].js" },
    });
    return config;
  },
};

export default nextConfig;
