// Run: node --test .claude/hooks/hooks.test.mjs   (also runs in CI)
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, statSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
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

// The handoff is ignored by Git here, so `git status` never lists it. Times are epoch seconds.
const HANDOFF = "work/handoffs/sam-012-login.md";
const T = 1_700_000_000;

function ignoredHandoffRepo(files) {
  const dir = repo();
  writeFileSync(join(dir, ".gitignore"), "work/handoffs/*\n!work/handoffs/_template.md\n");
  for (const [path, mtime] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), `contents of ${path}\n`);
    utimesSync(join(dir, path), mtime, mtime);
  }
  assert.equal(spawnSync("git", ["check-ignore", "-q", HANDOFF], { cwd: dir }).status, 0, "handoff must be ignored");
  return dir;
}

// Every path outside .git with its contents and mtime.
const tree = (dir) => readdirSync(dir, { recursive: true })
  .filter((p) => p !== ".git" && !p.startsWith(".git/"))
  .sort()
  .map((p) => {
    const s = statSync(join(dir, p));
    return [p, s.isFile() ? readFileSync(join(dir, p), "utf8") : null, s.isFile() ? s.mtimeMs : null];
  });

// Runs the stop hook, requiring a clean exit (a crash must not pass as "quiet") and an untouched tree.
function stop(dir) {
  const before = tree(dir);
  const r = spawnSync("node", [join(hooks, "stop-reminder.mjs")], { input: "{}", env: { ...process.env, CLAUDE_PROJECT_DIR: dir }, encoding: "utf8" });
  assert.deepEqual(tree(dir), before, "stop hook must not change the project");
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stderr, "");
  return r.stdout;
}

test("stop reminder fires when the ignored handoff is older than changed code", () => {
  assert.match(stop(ignoredHandoffRepo({ [HANDOFF]: T, "src/app.ts": T + 60 })), /"decision":"block"/);
  // Newer than one changed file is not enough: the newest one counts, in either listing order.
  assert.match(stop(ignoredHandoffRepo({ "src/a.ts": T, [HANDOFF]: T + 60, "src/b.ts": T + 120 })), /"decision":"block"/);
  assert.match(stop(ignoredHandoffRepo({ "src/a.ts": T + 120, [HANDOFF]: T + 60, "src/b.ts": T })), /"decision":"block"/);
});

test("stop reminder stays quiet when the ignored handoff is at least as new as the newest code", () => {
  assert.equal(stop(ignoredHandoffRepo({ "src/a.ts": T, "src/b.ts": T + 60, [HANDOFF]: T + 60 })), "");
  assert.equal(stop(ignoredHandoffRepo({ "src/a.ts": T, "src/b.ts": T + 60, [HANDOFF]: T + 120 })), "");
  // A later docs edit is not code, so it does not make the handoff stale.
  assert.equal(stop(ignoredHandoffRepo({ "src/a.ts": T, [HANDOFF]: T + 60, "docs/notes.md": T + 120 })), "");
});

test("stop reminder fires when the ignored handoff is missing", () => {
  assert.match(stop(ignoredHandoffRepo({ "src/app.ts": T })), /"decision":"block"/);
  // Another branch's handoff does not count.
  assert.match(stop(ignoredHandoffRepo({ "src/app.ts": T, "work/handoffs/other.md": T + 60 })), /"decision":"block"/);
});
