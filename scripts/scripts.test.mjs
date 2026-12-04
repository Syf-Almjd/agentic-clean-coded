// Run: node --test scripts/scripts.test.mjs   (also runs in CI)
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const repoRoot = resolve(new URL("..", import.meta.url).pathname);
const archCheck = join(repoRoot, "scripts/arch-check.mjs");
const adoptScript = join(repoRoot, "scripts/adopt.sh");
const docsCheck = join(repoRoot, "scripts/docs-check.sh");
const prTypeDetect = join(repoRoot, "scripts/pr-type-detect.sh");

function tmpRepo(prefix = "scripts-") {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  spawnSync("git", ["init", "-q", "-b", "main"], { cwd: dir });
  spawnSync("git", ["config", "user.email", "test@example.test"], { cwd: dir });
  spawnSync("git", ["config", "user.name", "Test"], { cwd: dir });
  return dir;
}

const lines = (n, line = "export const x = 1;") => Array.from({ length: n }, () => line).join("\n") + "\n";

test("arch-check enforces line limits and Hard Rule 8 (no console.* in service layers)", () => {
  const dir = tmpRepo("arch-");
  mkdirSync(join(dir, "services/demo/src/http"), { recursive: true });
  writeFileSync(join(dir, "services/demo/src/main.ts"), "console.log('cli ok');\n");
  writeFileSync(join(dir, "services/demo/src/http/routes.ts"), "export const ok = 1;\n");
  assert.equal(spawnSync("node", [archCheck, dir], { encoding: "utf8" }).status, 0);

  writeFileSync(join(dir, "services/demo/src/http/routes.ts"), "export const f = () => console.log('bad');\n");
  const rConsole = spawnSync("node", [archCheck, dir], { encoding: "utf8" });
  assert.equal(rConsole.status, 1);
  assert.match(rConsole.stdout, /service-kit logger/);

  writeFileSync(join(dir, "services/demo/src/http/routes.ts"), lines(310));
  const rLines = spawnSync("node", [archCheck, dir], { encoding: "utf8" });
  assert.equal(rLines.status, 1);
  assert.match(rLines.stdout, /311 lines|310 lines/);
});

test("arch-check baseline ratchets grandfathered files and blocks regressions or new violations", () => {
  const dir = tmpRepo("baseline-");
  mkdirSync(join(dir, "src"), { recursive: true });
  writeFileSync(join(dir, "src/legacy.ts"), lines(350));

  assert.equal(spawnSync("node", [archCheck, dir], { encoding: "utf8" }).status, 1);
  assert.equal(spawnSync("node", [archCheck, dir, "--write-baseline"], { encoding: "utf8" }).status, 0);
  assert.equal(spawnSync("node", [archCheck, dir], { encoding: "utf8" }).status, 0);

  // Growing a grandfathered file fails
  writeFileSync(join(dir, "src/legacy.ts"), lines(355));
  const rGrow = spawnSync("node", [archCheck, dir], { encoding: "utf8" });
  assert.equal(rGrow.status, 1);
  assert.match(rGrow.stdout, /grew to/);

  // Restoring legacy and adding a new oversized file fails
  writeFileSync(join(dir, "src/legacy.ts"), lines(350));
  writeFileSync(join(dir, "src/new-feature.ts"), lines(320));
  assert.equal(spawnSync("node", [archCheck, dir], { encoding: "utf8" }).status, 1);

  // Shrinking legacy below 300 passes and prints HINT
  writeFileSync(join(dir, "src/new-feature.ts"), "export const small = 1;\n");
  writeFileSync(join(dir, "src/legacy.ts"), lines(20));
  const rHint = spawnSync("node", [archCheck, dir], { encoding: "utf8" });
  assert.equal(rHint.status, 0);
  assert.match(rHint.stdout, /HINT/);
});

test("arch-check --changed checks only modified and untracked files", () => {
  const dir = tmpRepo("changed-");
  mkdirSync(join(dir, "src"), { recursive: true });
  writeFileSync(join(dir, "src/old.ts"), lines(350));
  spawnSync("git", ["add", "."], { cwd: dir });
  spawnSync("git", ["commit", "-q", "-m", "init"], { cwd: dir });

  writeFileSync(join(dir, "src/fresh.ts"), "export const ok = 1;\n");
  assert.equal(spawnSync("node", [archCheck, dir, "--changed", "HEAD"], { encoding: "utf8" }).status, 0);

  writeFileSync(join(dir, "src/fresh.ts"), lines(320));
  assert.equal(spawnSync("node", [archCheck, dir, "--changed", "HEAD"], { encoding: "utf8" }).status, 1);

  // an uncommitted edit to a tracked file counts as changed
  writeFileSync(join(dir, "src/fresh.ts"), "export const ok = 1;\n");
  writeFileSync(join(dir, "src/old.ts"), lines(360));
  assert.equal(spawnSync("node", [archCheck, dir, "--changed", "HEAD"], { encoding: "utf8" }).status, 1);

  // a base ref that doesn't exist fails instead of passing
  assert.equal(spawnSync("node", [archCheck, dir, "--changed", "origin/nope"], { encoding: "utf8" }).status, 2);
});

test("adopt.sh overlays harness non-destructively onto an existing repo and passes all checks", () => {
  const dir = tmpRepo("adopt-");
  mkdirSync(join(dir, "src"), { recursive: true });
  mkdirSync(join(dir, "apps/shop"), { recursive: true }); // existing app without an AGENTS.md
  writeFileSync(join(dir, "apps/shop/notes.md"), "[gone](old/gone.md)\n"); // existing broken link
  writeFileSync(join(dir, "README.md"), "# My Existing App\n");
  writeFileSync(join(dir, "package.json"), '{"name":"existing-app"}\n');
  writeFileSync(join(dir, "src/legacy.ts"), lines(350));
  writeFileSync(join(dir, "src/index.ts"), "export const ok = true;\n");

  // Dry run creates nothing
  const dry = spawnSync("bash", [adoptScript, dir, "--dry-run"], { encoding: "utf8" });
  assert.equal(dry.status, 0, dry.stderr);
  assert.equal(existsSync(join(dir, "AGENTS.md")), false);

  // Real run overlays harness while keeping existing files intact
  const run = spawnSync("bash", [adoptScript, dir], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr + run.stdout);
  assert.equal(readFileSync(join(dir, "README.md"), "utf8"), "# My Existing App\n");
  assert.equal(readFileSync(join(dir, "package.json"), "utf8"), '{"name":"existing-app"}\n');
  for (const f of ["AGENTS.md", "CLAUDE.md", "ownership.yml", ".agentic.json", ".arch-baseline.json", ".gitattributes", ".claude/commands/adopt.md", ".github/workflows/agentic-checks.yml"]) {
    assert.equal(existsSync(join(dir, f)), true, `missing ${f}`);
  }
  assert.match(readFileSync(join(dir, ".gitattributes"), "utf8"), /docs\/lessons\.md merge=union/);
  assert.equal(readFileSync(join(dir, "CLAUDE.md"), "utf8"), "@AGENTS.md\n");
  assert.equal(existsSync(join(dir, "scripts/freshness.mjs")), true);

  // All harness checks pass immediately inside the adopted repo
  assert.equal(spawnSync("bash", ["scripts/docs-check.sh"], { cwd: dir, encoding: "utf8" }).status, 0);
  assert.equal(spawnSync("node", ["scripts/arch-check.mjs"], { cwd: dir, encoding: "utf8" }).status, 0);
  // Without clearing NODE_TEST_CONTEXT a nested `node --test` exits 0 even when its tests fail.
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const hookRun = spawnSync("node", ["--test", ".claude/hooks/hooks.test.mjs"], { cwd: dir, env, encoding: "utf8" });
  assert.equal(hookRun.status, 0, hookRun.stdout);

  // New oversized file fails arch-check
  writeFileSync(join(dir, "src/new-feature.ts"), lines(320));
  assert.equal(spawnSync("node", ["scripts/arch-check.mjs"], { cwd: dir, encoding: "utf8" }).status, 1);

  // Re-running adopt.sh is idempotent and does not overwrite edits
  writeFileSync(join(dir, "AGENTS.md"), "# Custom AGENTS\n");
  const rerun = spawnSync("bash", [adoptScript, dir], { encoding: "utf8" });
  assert.equal(rerun.status, 0);
  assert.equal(readFileSync(join(dir, "AGENTS.md"), "utf8"), "# Custom AGENTS\n");
});

test("docs-check.sh fails on broken markdown links and passes without services/ or apps/", () => {
  const dir = tmpRepo("docs-");
  writeFileSync(join(dir, "AGENTS.md"), "# Agents\n");
  assert.equal(spawnSync("bash", [docsCheck], { cwd: dir, encoding: "utf8" }).status, 0);

  writeFileSync(join(dir, "README.md"), "See [missing](docs/does-not-exist.md).\n");
  const broken = spawnSync("bash", [docsCheck], { cwd: dir, encoding: "utf8" });
  assert.equal(broken.status, 1);
  assert.match(broken.stdout, /BROKEN/);
});

test("pr-type-detect.sh classifies multi-language tests as 0-trivial and root migrations as 2-coordinated", () => {
  const dir = tmpRepo("prtype-");
  writeFileSync(join(dir, "README.md"), "init\n");
  spawnSync("git", ["add", "."], { cwd: dir });
  spawnSync("git", ["commit", "-q", "-m", "init"], { cwd: dir });
  spawnSync("git", ["checkout", "-q", "-b", "feat"], { cwd: dir });

  writeFileSync(join(dir, "foo.test.mjs"), "export const t = 1;\n");
  writeFileSync(join(dir, "bar_test.dart"), "void main() {}\n");
  spawnSync("git", ["add", "."], { cwd: dir });
  spawnSync("git", ["commit", "-q", "-m", "tests"], { cwd: dir });
  const t0 = spawnSync("bash", [prTypeDetect, "main"], { cwd: dir, encoding: "utf8" });
  assert.equal(t0.status, 0);
  assert.match(t0.stdout, /^0-trivial/);

  mkdirSync(join(dir, "migrations"), { recursive: true });
  writeFileSync(join(dir, "migrations/001_init.sql"), "CREATE TABLE t (id int);\n");
  spawnSync("git", ["add", "."], { cwd: dir });
  spawnSync("git", ["commit", "-q", "-m", "migration"], { cwd: dir });
  const t2 = spawnSync("bash", [prTypeDetect, "main"], { cwd: dir, encoding: "utf8" });
  assert.equal(t2.status, 0);
  assert.match(t2.stdout, /^2-coordinated/);
});
