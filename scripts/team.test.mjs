// The external worker runner, driven through its CLI with fake opencode and codex programs.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const worker = fileURLToPath(new URL("../workflow/team/scripts/worker.mjs", import.meta.url));

// FAKE_ACTION decides what the fake worker does: edit, test, fail, sleep or nothing.
const fake = `#!/usr/bin/env node
const fs = require("node:fs");
const input = fs.readFileSync(0, "utf8");
const config = fs.existsSync(".opencode/opencode.json") ? JSON.parse(fs.readFileSync(".opencode/opencode.json", "utf8")) : null;
fs.writeFileSync(process.env.FAKE_LOG, JSON.stringify({ name: require("node:path").basename(process.argv[1]), args: process.argv.slice(2), input, config, cwd: process.cwd() }));
const action = process.env.FAKE_ACTION;
if (action === "edit") fs.writeFileSync("src.js", "export const answer = 42;\\n");
if (action === "test") { fs.mkdirSync("test", { recursive: true }); fs.writeFileSync("test/a.test.js", "// weakened\\n"); fs.writeFileSync("src.js", "x\\n"); }
if (action === "sleep") setTimeout(() => {}, 60000);
console.log(JSON.stringify({ type: "turn.completed", usage: { input_tokens: 100, cached_input_tokens: 40, output_tokens: 7 } }));
process.exitCode = action === "fail" ? 3 : 0;
`;

function setup(t, team) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "team-")));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const project = join(root, "my project");
  const bin = join(root, "bin");
  mkdirSync(bin);
  mkdirSync(project);
  for (const name of ["opencode", "codex"]) writeFileSync(join(bin, name), fake, { mode: 0o755 });
  const git = (...args) => spawnSync("git", args, { cwd: project, encoding: "utf8" });
  git("init", "--quiet", "--initial-branch=main");
  git("config", "commit.gpgsign", "true"); // a signing setup must not stop the worker's commit
  git("config", "gpg.program", "false");
  writeFileSync(join(project, "src.js"), "export const answer = 0;\n");
  git("add", ".");
  git("-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", "commit", "--quiet", "-m", "init");
  mkdirSync(join(project, ".agentic"));
  if (team) writeFileSync(join(project, ".agentic/team.json"), JSON.stringify(team));
  writeFileSync(join(root, "brief.md"), "# Task: Answer Fix\nGoal: make answer 42.\n");
  const log = join(root, "fake.json");
  const run = (action = "edit", args = [join(root, "brief.md")]) => {
    const result = spawnSync(process.execPath, [worker, ...args], {
      cwd: project, encoding: "utf8", timeout: 30000,
      env: { ...process.env, PATH: bin + ":" + process.env.PATH, FAKE_ACTION: action, FAKE_LOG: log, NODE_TEST_CONTEXT: "" },
    });
    return { ...result, report: result.stdout.trim() ? JSON.parse(result.stdout) : null, fake: existsSync(log) ? JSON.parse(readFileSync(log, "utf8")) : null };
  };
  return { root, project, git, run };
}

const opencode = { workers: "external", cli: "opencode", model: "openrouter/some/model:free" };

test("an opencode worker edits its own worktree with limits, and its work lands on a branch", (t) => {
  const { root, project, git, run } = setup(t, opencode);
  const { status, report, fake: seen } = run();
  assert.equal(status, 0, JSON.stringify(report));
  assert.equal(report.status, "ok");
  assert.deepEqual(report.changed, ["src.js"]);
  assert.equal(report.worktree, join(root, "my project-team-answer-fix"));
  assert.equal(seen.cwd, report.worktree);
  assert.deepEqual(seen.args.slice(0, 7), ["run", "--format", "json", "--title", "worker answer-fix", "-m", opencode.model]);
  assert.match(seen.args.at(-1), /Do not change tests[\s\S]*make answer 42/);
  assert.equal(seen.config.permission["*"], "deny");
  assert.equal(seen.config.permission.read["*.env"], "deny");
  assert.equal(seen.config.small_model, opencode.model);
  assert.ok(!existsSync(join(report.worktree, ".opencode")), "the worker config is removed afterwards");
  assert.equal(git("show", "team/answer-fix:src.js").stdout, "export const answer = 42;\n");
  assert.equal(readFileSync(join(project, "src.js"), "utf8"), "export const answer = 0;\n", "the lead's checkout is untouched");
  assert.equal(report.tokens, null, "opencode usage is not documented, so it stays unknown");
});

test("a codex worker runs sandboxed with the chosen profile and reports tokens", (t) => {
  const { run } = setup(t, { workers: "external", cli: "codex", model: "openai/gpt-oss-20b", profile: "agentic-openrouter" });
  const { status, report, fake: seen } = run();
  assert.equal(status, 0);
  assert.deepEqual(seen.args.slice(0, 7), ["exec", "--json", "--ephemeral", "--color", "never", "--sandbox", "workspace-write"]);
  assert.ok(seen.args.includes("sandbox_workspace_write.network_access=false"));
  assert.deepEqual(seen.args.slice(-7), ["-C", report.worktree, "-m", "openai/gpt-oss-20b", "-p", "agentic-openrouter", "-"]);
  assert.match(seen.input, /make answer 42/);
  assert.deepEqual(report.tokens, { input: 100, cached: 40, output: 7 });
});

test("changing a test fails the run and names the file", (t) => {
  const { run } = setup(t, opencode);
  const { status, report } = run("test");
  assert.equal(status, 1);
  assert.equal(report.status, "protected");
  assert.deepEqual(report.protected, ["test/a.test.js"]);
});

test("a failed, idle or slow worker is reported as such", (t) => {
  assert.equal(setup(t, opencode).run("fail").report.status, "error");
  assert.equal(setup(t, opencode).run("nothing").report.status, "no-changes");
  const slow = setup(t, { ...opencode, timeoutMinutes: 0.02 }).run("sleep");
  assert.equal(slow.status, 1);
  assert.equal(slow.report.status, "timeout");
});

test("refuses before starting a worker", (t) => {
  const cases = [
    [null, /No valid \.agentic\/team\.json/],
    [{ workers: "host", model: "haiku" }, /external workers only/],
    [{ ...opencode, cli: "aider" }, /cli must be/],
    [{ ...opencode, model: "x; rm -rf /" }, /model must be/],
    [{ ...opencode, timeoutMinutes: 500 }, /timeoutMinutes/],
  ];
  for (const [team, message] of cases) {
    const { run } = setup(t, team);
    const { status, stderr, fake: seen } = run();
    assert.equal(status, 1);
    assert.match(stderr, message);
    assert.equal(seen, null, "no worker ran");
  }
  const dirty = setup(t, opencode);
  writeFileSync(join(dirty.project, "src.js"), "uncommitted\n");
  assert.match(dirty.run().stderr, /Commit the tests/);
  const twice = setup(t, opencode);
  assert.equal(twice.run().status, 0);
  assert.match(twice.run().stderr, /already exists/);
  const own = setup(t, opencode);
  mkdirSync(join(own.project, ".opencode"));
  assert.match(own.run().stderr, /own \.opencode folder/);
  assert.equal(own.git("branch", "--list", "team/*").stdout, "");
});
