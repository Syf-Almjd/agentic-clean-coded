// Run: node --test scripts/scripts.test.mjs   (also runs in CI)
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const docsCheck = join(repoRoot, "scripts/docs-check.sh");
const prTypeDetect = join(repoRoot, "scripts/pr-type-detect.sh");

function tmpRepo(prefix = "scripts-") {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  spawnSync("git", ["init", "-q", "-b", "main"], { cwd: dir });
  spawnSync("git", ["config", "user.email", "test@example.test"], { cwd: dir });
  spawnSync("git", ["config", "user.name", "Test"], { cwd: dir });
  return dir;
}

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
