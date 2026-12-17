import assert from "node:assert/strict";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { copyGuardrails, fixture, installed, snapshot, write } from "./guardrails-helpers.mjs";

// A project whose test command logs each run and takes its result from files outside the project.
function stopFixture(t, { test: command, ...config } = {}) {
  const f = fixture(t);
  const log = join(f.root, "runs.log");
  const result = join(f.root, "result");
  const runner = join(f.root, "suite.mjs");
  writeFileSync(result, "0");
  writeFileSync(runner, `import { appendFileSync, readFileSync } from "node:fs";
appendFileSync(${JSON.stringify(log)}, process.cwd() + "\\n");
for (let i = 1; i <= 100; i++) console.log("line-" + i + ".");
process.exitCode = Number(readFileSync(${JSON.stringify(result)}, "utf8"));
`);
  f.config({ test: command === undefined ? `node "${runner}"` : command, ...config });
  f.commitAll();
  const runs = () => (existsSync(log) ? readFileSync(log, "utf8").trim().split("\n") : []);
  // Always exits 0, changes nothing in the project and prints either nothing or one block decision.
  async function stop(input = {}, cwd = f.project) {
    const before = snapshot(cwd);
    const r = await f.script("stop.mjs", { input: { session_id: "s1", hook_event_name: "Stop", cwd, ...input }, cwd });
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(snapshot(cwd), before, "the stop hook changed the project");
    if (!r.stdout.trim()) return null;
    const decision = JSON.parse(r.stdout);
    if (decision.decision === undefined) return null;
    assert.equal(decision.decision, "block");
    assert.equal(typeof decision.reason, "string");
    return decision;
  }
  return { ...f, result, runs, stop };
}

test("without a test command the stop hook does nothing", async (t) => {
  const { project, stop, runs } = stopFixture(t, { test: null });
  write(project, "src/app.js", "changed\n");
  assert.equal(await stop(), null);
  assert.deepEqual(runs(), []);
});

test("a failing test command blocks with the last 40 lines, until it passes", async (t) => {
  const { project, result, stop, runs } = stopFixture(t);
  write(project, "src/app.js", "changed\n");
  writeFileSync(result, "1");
  const blocked = await stop();
  assert.ok(blocked, "a failing suite must block");
  assert.match(blocked.reason, /line-100\./);
  assert.match(blocked.reason, /line-65\./);
  assert.doesNotMatch(blocked.reason, /line-5\d\./);
  assert.ok(await stop(), "a red result must not be remembered as green");
  assert.equal(runs().length, 2);
  writeFileSync(result, "0");
  assert.equal(await stop(), null);
  assert.deepEqual(runs(), [project, project, project], "the command must run from the project root");
});

test("after a green run it reruns only when code changes", async (t) => {
  const { project, git, stop, runs } = stopFixture(t);
  const after = async (count, label) => {
    assert.equal(await stop(), null);
    assert.equal(runs().length, count, label);
  };
  write(project, "src/app.js", "one\n");
  await after(1, "first change");
  await after(1, "nothing changed since the green run");
  write(project, "src/app.js", "two\n");
  await after(2, "a tracked file changed again");
  write(project, "src/new.js", "new\n");
  await after(3, "an untracked file appeared");
  write(project, "src/new.js", "newer\n");
  await after(4, "an untracked file changed");
  write(project, "README.md", "# Changed\n");
  write(project, "docs/notes.md", "new\n");
  await after(4, "only Markdown changed");
  git("add", "-A");
  write(project, "src/app.js", "three\n");
  await after(5, "a staged file changed again");
  rmSync(join(project, "src/new.js"));
  await after(6, "a file was deleted");
});

test("a Markdown-only change never runs the tests", async (t) => {
  const { project, result, stop, runs } = stopFixture(t);
  writeFileSync(result, "1");
  write(project, "README.md", "# Changed\n");
  write(project, "docs/guide.md", "new\n");
  assert.equal(await stop(), null);
  assert.deepEqual(runs(), []);
});

test("ignored files do not trigger a run", async (t) => {
  const { project, commitAll, stop, runs } = stopFixture(t);
  write(project, ".gitignore", "build/\n");
  commitAll();
  write(project, "src/app.js", "one\n");
  assert.equal(await stop(), null);
  write(project, "build/out.js", "generated\n");
  assert.equal(await stop(), null);
  assert.equal(runs().length, 1);
});

test("an active stop hook never loops", async (t) => {
  const { project, result, stop, runs } = stopFixture(t);
  write(project, "src/app.js", "changed\n");
  writeFileSync(result, "1");
  assert.equal(await stop({ stop_hook_active: true }), null);
  assert.equal(await stop({ stopHookActive: true }), null);
  assert.deepEqual(runs(), []);
  assert.ok(await stop({ stop_hook_active: false }));
});

test("a hanging test command stops at the timeout and blocks", async (t) => {
  const { project, stop } = stopFixture(t, { test: "echo started; sleep 25; echo finished", testTimeoutSeconds: 1 });
  write(project, "src/app.js", "changed\n");
  const start = Date.now();
  const blocked = await stop();
  assert.ok(Date.now() - start < 15_000, `took ${Date.now() - start} ms`);
  assert.ok(blocked, "a timeout is not a pass");
  assert.match(blocked.reason, /time/i);
  assert.ok(await stop(), "a timeout must not be remembered as green");
});

test("state lives in the Git directory of each worktree", async (t) => {
  const { root, project, git, stop, runs } = stopFixture(t);
  const other = join(root, "other tree");
  git("worktree", "add", "-q", "-b", "feat/b", other);
  for (const dir of [project, other]) write(dir, "src/app.js", "same change\n");
  assert.equal(await stop(), null);
  assert.equal(await stop({}, other), null);
  assert.deepEqual(runs(), [project, other]);
  assert.equal(await stop({}, other), null);
  assert.equal(runs().length, 2);
});

test("bad input, a broken config or no Git never crash the stop hook", async (t) => {
  const { project, script } = stopFixture(t);
  write(project, "src/app.js", "changed\n");
  for (const input of ["", "not json", "null"]) {
    const r = await script("stop.mjs", { input });
    assert.equal(r.status, 0, `${JSON.stringify(input)}: ${r.stderr}`);
    assert.doesNotMatch(r.stderr, /^\s+at .+:\d+:\d+\)?$/m, "stack trace");
  }
  write(project, `${installed}/config.json`, "{ not json");
  const broken = await script("stop.mjs", { input: {} });
  assert.equal(broken.status, 0, broken.stderr);
  assert.ok(broken.output.trim(), "a broken config.json must be reported");
  const plain = fixture(t, { git: false });
  copyGuardrails(plain.project);
  plain.config({ test: "exit 1" });
  const noGit = await plain.script("stop.mjs", { input: {} });
  assert.equal(noGit.status, 0, noGit.stderr);
  assert.doesNotMatch(noGit.stderr, /^\s+at .+:\d+:\d+\)?$/m, "stack trace");
});
