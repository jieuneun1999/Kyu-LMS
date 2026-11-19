import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    ".next-cf/**",
    ".next-catalogue/**",
    ".next-stage1/**",
    ".next-stage3/**",
    ".open-next/**",
    ".wrangler/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "scripts/**",
    // CourseBridge is a separate app with its own lint config.
    "coursebridge/**",
    // Git-ignored local evidence tooling (vendored bundles); never project source.
    "docs/evidence/local/**",
  ]),
]);

export default eslintConfig;
