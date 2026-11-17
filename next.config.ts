import type { NextConfig } from "next";
import { isSupabasePublicKey } from "./src/lib/supabase/public-key";

const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const serverKey = process.env.SUPABASE_SECRET_KEY;
if (publicKey && (!isSupabasePublicKey(publicKey) || publicKey === serverKey)) {
  throw new Error("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY requires a Supabase publishable or legacy anon key.");
}

const nextConfig: NextConfig = {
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
    return config;
  },
};

export default nextConfig;
