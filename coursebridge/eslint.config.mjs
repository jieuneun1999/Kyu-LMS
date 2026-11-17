import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([...nextVitals, ...nextTs, globalIgnores([".next/**", ".open-next/**", ".wrangler/**", ".next-mai-test/**", ".next-mai-gemini/**", ".data/**", "next-env.d.ts", "scripts/**", "tests/**"])]);
