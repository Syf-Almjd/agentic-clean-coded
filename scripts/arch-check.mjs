#!/usr/bin/env node
// Enforces the dependency rule and the simplicity limits in docs/architecture.md.
// Usage: node scripts/arch-check.mjs [root]
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, relative, sep } from "node:path";

const root = process.argv[2] ?? process.cwd();
const MAX_LINES = 300;
const SKIP = new Set(["node_modules", "dist", ".next", ".dart_tool", "build", ".turbo", "generated"]);
const isTest = (f) => /\.(test|spec)\.tsx?$|_test\.dart$/.test(f);

function* walk(dir) {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (/\.(ts|tsx|dart)$/.test(name) && !name.endsWith(".d.ts")) yield p;
  }
}

const imports = (src) => [...src.matchAll(/(?:import|export)[^'"]*?from\s+['"]([^'"]+)['"]|import\s+['"]([^'"]+)['"]/g)].map((m) => m[1] ?? m[2]);
const FRAMEWORKS = ["fastify", "pg", "nodemailer", "jose", "@app/service-kit"];

const rules = [
  { name: "domain is pure", where: /^services\/[^/]+\/src\/domain\//,
    bad: (i) => /(^|\/)(application|infrastructure|http)\//.test(i) || FRAMEWORKS.includes(i) || i === "@app/contracts" },
  { name: "application depends only on domain and ports", where: /^services\/[^/]+\/src\/application\//,
    bad: (i) => /(^|\/)(infrastructure|http)\//.test(i) || FRAMEWORKS.includes(i) },
  { name: "web routes stay thin", where: /^apps\/web\/app\//, bad: (i) => i.startsWith("@/lib/"), text: /\bfetch\(/ },
  { name: "web views go through their view-model", where: /^apps\/web\/features\/.*\.tsx$/, bad: (i) => i.startsWith("@/lib/"), text: /\bfetch\(/ },
  { name: "mobile views go through their view-model", where: /^apps\/mobile\/lib\/features\/.*_view\.dart$/, bad: (i) => i.startsWith("package:http") || i.includes("/data/") },
];

const problems = [];
for (const top of ["services", "apps", "packages"]) {
  for (const file of walk(join(root, top))) {
    const rel = relative(root, file).split(sep).join("/");
    if (rel.startsWith("apps/web/") && !/^apps\/web\/(app|features|lib)\//.test(rel)) continue;
    if (isTest(rel)) continue;
    const src = readFileSync(file, "utf8");
    const lines = src.split("\n").length;
    if (lines > MAX_LINES) problems.push(`${rel}: ${lines} lines (max ${MAX_LINES}). Split it by responsibility.`);
    const service = rel.match(/^services\/([^/]+)\//)?.[1];
    for (const imp of imports(src)) {
      if (service && (/\.\.\/\.\.\/\.\.\/services\//.test(imp) || (/^@app\/(?!contracts|service-kit|config)/.test(imp) && imp !== `@app/${service}`))) {
        problems.push(`${rel}: imports another service (${imp}). Talk through packages/contracts.`);
      }
      for (const r of rules) if (r.where.test(rel) && r.bad(imp)) problems.push(`${rel}: "${r.name}" broken by import ${imp}`);
    }
    for (const r of rules) if (r.text && r.where.test(rel) && r.text.test(src)) problems.push(`${rel}: "${r.name}" broken by direct network call`);
  }
}

if (problems.length) {
  console.log(problems.map((p) => `ARCH  ${p}`).join("\n"));
  console.log(`\narch-check: ${problems.length} problem(s). See docs/architecture.md.`);
  process.exit(1);
}
console.log("arch-check: ok");
