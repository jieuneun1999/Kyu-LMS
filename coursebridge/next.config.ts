import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
