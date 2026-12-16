// Run: node --test .claude/hooks/hooks.test.mjs   (also runs in CI)
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const hooks = fileURLToPath(new URL(".", import.meta.url));

function repo({ claim } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "hooks-"));
  spawnSync("git", ["init", "-q", "-b", "sam/012-login"], { cwd: dir });
  // A fixture, not the project's file: these tests also run in adopted repos with other lanes.
  writeFileSync(join(dir, "ownership.yml"), "shared: [work/, docs/lessons.md]\nlanes:\n  identity: [services/identity/]\n");
  mkdirSync(join(dir, "work/claims"), { recursive: true });
  if (claim) writeFileSync(join(dir, "work/claims/012-login.md"), claim);
  return dir;
}

const run = (hook, dir, toolInput) =>
  spawnSync("node", [join(hooks, hook)], { input: JSON.stringify({ tool_input: toolInput }), env: { ...process.env, CLAUDE_PROJECT_DIR: dir } }).status;

const D = "DR" + "OP"; // keep this file from tripping the guard when read via shell
const destructive = [
  `psql -c "${D} TABLE users"`,
  "terraform " + "destroy -auto-approve",
  "git push --" + "force origin main",
  "kubectl " + "delete ns prod",
  "docker volume " + "rm pgdata",
  "pnpm --filter @app/identity migrate" + ":down",
];
const K = "kubectl " + "delete";
const safe = [
  "pnpm test", "kubectl get pods", "git push origin sam/012",
  `cat > m.sql <<EOF\n${D} TABLE users;\nEOF`,
  `cat > ci.yml <<'EOF'\nrun: ${K} ns pr-1\nEOF\necho ok`,
];
destructive.push(`bash <<'EOF'\n${K} ns prod\nEOF`, `cat > a <<'EOF'\nx\nEOF\n${K} ns prod`);

test("guard blocks destructive commands without approval", () => {
  const dir = repo();
  for (const c of destructive) assert.equal(run("guard.mjs", dir, { command: c }), 2, c);
});

test("guard allows safe commands, including writing migration files", () => {
  const dir = repo();
  for (const c of safe) assert.equal(run("guard.mjs", dir, { command: c }), 0, c);
});

test("guard allows destructive commands with an approved 4-destructive claim", () => {
  const dir = repo({ claim: "Lane: infra\nBranch: sam/012-login\nType: 4-destructive\nApproved-by: lead\n" });
  assert.equal(run("guard.mjs", dir, { command: "terraform " + "destroy" }), 0);
});

test("ownership allows anything when the branch holds no claim", () => {
  const dir = repo();
  assert.equal(run("ownership-check.mjs", dir, { file_path: join(dir, "services/gateway/x.ts") }), 0);
});

test("ownership keeps a claimed agent inside its lane plus shared paths", () => {
  const dir = repo({ claim: "Lane: identity\nBranch: sam/012-login\n" });
  assert.equal(run("ownership-check.mjs", dir, { file_path: join(dir, "services/identity/src/a.ts") }), 0);
  assert.equal(run("ownership-check.mjs", dir, { file_path: "services/identity/src/a.ts" }), 0);
  assert.equal(run("ownership-check.mjs", dir, { file_path: join(dir, "docs/lessons.md") }), 0);
  assert.equal(run("ownership-check.mjs", dir, { file_path: join(dir, "services/gateway/src/a.ts") }), 2);
});

test("ownership enforces path boundaries so src/api does not match src/api-v2", () => {
  const dir = repo({ claim: "Lane: api\nBranch: sam/012-login\n" });
  writeFileSync(join(dir, "ownership.yml"), "shared: [work/]\nlanes:\n  api: [src/api]\n");
  assert.equal(run("ownership-check.mjs", dir, { file_path: join(dir, "src/api/index.ts") }), 0);
  assert.equal(run("ownership-check.mjs", dir, { file_path: "src/api/handler.ts" }), 0);
  assert.equal(run("ownership-check.mjs", dir, { file_path: join(dir, "src/api-v2/index.ts") }), 2);
  assert.equal(run("ownership-check.mjs", dir, { file_path: "src/api-v2/handler.ts" }), 2);
});

test("stop reminder fires once when code changed without a handoff", () => {
  const dir = repo();
  mkdirSync(join(dir, "docs"), { recursive: true });
  writeFileSync(join(dir, "docs/notes.md"), "doc only");
  const go = (extra = {}) => spawnSync("node", [join(hooks, "stop-reminder.mjs")], { input: JSON.stringify(extra), env: { ...process.env, CLAUDE_PROJECT_DIR: dir } }).stdout.toString();
  assert.equal(go(), ""); // docs alone do not trigger
  mkdirSync(join(dir, "src"), { recursive: true });
  writeFileSync(join(dir, "src/app.ts"), "x");
  assert.match(go(), /"decision":"block"/);
  assert.equal(go({ stop_hook_active: true }), ""); // never loops
  mkdirSync(join(dir, "work/handoffs"), { recursive: true });
  writeFileSync(join(dir, "work/handoffs/sam-012-login.md"), "done");
  assert.equal(go(), "");
});
