import { ESLint } from "eslint";
import { execFileSync } from "node:child_process";
import { writeFileSync, mkdirSync, readFileSync } from "node:fs";
import { resolve, relative, dirname } from "node:path";

const base = process.argv[3] ?? "ab184ec77ae23eb70b0ca38ed2ae8dc1a443cf59";
const eslint = new ESLint();
const current = await eslint.lintFiles(["src", "tests", "next.config.ts", "eslint.config.mjs", "tailwind.config.ts"]);
const paths = execFileSync("git", ["ls-tree", "-r", "--name-only", base], { encoding: "utf8" }).trim().split("\n").filter((path) => /\.(tsx?|mjs)$/.test(path));
const baseline = [];
for (const path of paths) {
  if (await eslint.isPathIgnored(resolve(path))) continue;
  const code = execFileSync("git", ["show", `${base}:${path}`], { encoding: "utf8" });
  baseline.push(...await eslint.lintText(code, { filePath: resolve(path) }));
}
function findings(results) {
  return results.flatMap((result) => result.messages.map((message) => ({
    path: relative(process.cwd(), result.filePath).replaceAll("\\", "/"),
    rule: message.ruleId,
    severity: message.severity,
    line: message.line,
    sourceLine: (result.source ?? readFileSync(result.filePath, "utf8")).split(/\r?\n/)[message.line - 1]?.trim(),
    message: message.message,
  })));
}
const before = findings(baseline);
const after = findings(current);
const unmatched = [...before];
const added = after.filter((finding) => {
  const match = unmatched.findIndex((old) => old.path === finding.path && old.rule === finding.rule && old.severity === finding.severity && old.sourceLine === finding.sourceLine && old.message.split("\n")[0] === finding.message.split("\n")[0]);
  if (match < 0) return true;
  unmatched.splice(match, 1);
  return false;
});
const result = { base, checkedAt: new Date().toISOString(), baseline: before, current: after, added };
const evidencePath = process.argv[2] ?? "docs/evidence/local/lint-comparison.json";
mkdirSync(dirname(evidencePath), { recursive: true });
writeFileSync(evidencePath, JSON.stringify(result, null, 2));
console.log(JSON.stringify({ baselineErrors: before.filter((item) => item.severity === 2).length, baselineWarnings: before.filter((item) => item.severity === 1).length, currentErrors: after.filter((item) => item.severity === 2).length, currentWarnings: after.filter((item) => item.severity === 1).length, introducedFindings: added.map(({ path, rule, line }) => ({ path, rule, line })) }, null, 2));
if (added.length) process.exitCode = 1;
