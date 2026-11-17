import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingIncludes: { "/*": ["./supabase/certs/prod-ca-2021.crt"] },
  distDir: process.env.COURSEBRIDGE_LOCAL_TEST_BUILD === "gemini" ? ".next-mai-gemini" :
    process.env.COURSEBRIDGE_LOCAL_TEST_BUILD === "1" ? ".next-mai-test" : ".next",
  agentRules: false,
  logging: {
    incomingRequests: {
      ignore: [/^\/oauth\/authorize(?:\?|\/decision(?:\?|$)|$)/, /^\/login\?next=/],
    },
  },
  serverExternalPackages: ["@electric-sql/pglite"],
  poweredByHeader: false,
};

export default nextConfig;
