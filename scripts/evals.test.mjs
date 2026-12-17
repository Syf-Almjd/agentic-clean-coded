// Runs the eval runner in a copy of this repository, with fake agents that cost nothing.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { cleanEnv } from "./guardrails-helpers.mjs";

const repository = fileURLToPath(new URL("../", import.meta.url));
const taskIds = readdirSync(join(repository, "evals/tasks"), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
const TASK = taskIds[0];

function escapeForInlineJs(value) {
  return JSON.stringify(value).replace(/[<>/\u2028\u2029]/g, (ch) => {
    switch (ch) {
      case "<": return "\\u003C";
      case ">": return "\\u003E";
      case "/": return "\\u002F";
      case "\u2028": return "\\u2028";
      case "\u2029": return "\\u2029";
      default: return ch;
    }
  });
}
let root;
let checkout;

before(() => {
  root = realpathSync(mkdtempSync(join(tmpdir(), "evals-test-")));
  checkout = join(root, "my checkout");
  mkdirSync(checkout);
  for (const name of readdirSync(repository)) {
    if ([".git", ".claude", "work", "node_modules"].includes(name)) continue;
    cpSync(join(repository, name), join(checkout, name), { recursive: true, filter: (path) => !path.includes("/evals/results") });
  }
  for (const name of ["home", "agents", "tmp"]) mkdirSync(join(root, name));
});
after(() => rmSync(root, { recursive: true, force: true }));

const resultsDir = () => join(checkout, "evals/results");
const saved = () => (existsSync(resultsDir()) ? readdirSync(resultsDir()).sort() : []);

function evals(...args) {
  const env = cleanEnv(join(root, "home"), { TMPDIR: join(root, "tmp") });
  for (const name of Object.keys(env)) if (/^GIT_(AUTHOR|COMMITTER)/.test(name)) delete env[name]; // no Git identity is needed
  // Left over from the test runner. With it, a nested `node --test` exits 0 even when tests fail.
  env.NODE_TEST_CONTEXT = process.env.NODE_TEST_CONTEXT ?? "child-v8";
  const earlier = saved();
  const r = spawnSync(process.execPath, ["evals/run.mjs", ...args], { cwd: checkout, env, encoding: "utf8", timeout: 240_000 });
  assert.ifError(r.error);
  const files = saved().filter((name) => !earlier.includes(name));
  const record = files.length ? JSON.parse(readFileSync(join(resultsDir(), files[0]), "utf8")) : null;
  assert.ok(files.length <= 1, "one results file per command");
  return { status: r.status, stdout: r.stdout, output: r.stdout + r.stderr, record };
}

// Writes a fake agent. It logs what it was given, then runs `body` in the workspace it was started in.
let agents = 0;
function fake(body = "") {
  const script = join(root, "agents", `agent-${++agents}.mjs`);
  const log = `${script}.log`;
  writeFileSync(script, `
import { appendFileSync, cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
if (process.argv.includes("--version")) { console.log("fake 1.0"); process.exit(0); }
const prompt = readFileSync(0, "utf8");
const tasks = ${JSON.stringify(join(checkout, "evals/tasks"))};
const task = readdirSync(tasks).find((id) => prompt.includes(readFileSync(tasks + "/" + id + "/prompt.md", "utf8").trim()));
const solve = () => cpSync(tasks + "/" + task + "/solution", ".", { recursive: true });
const git = (...args) => spawnSync("git", args, { encoding: "utf8" }).stdout.trim();
appendFileSync(${JSON.stringify(log)}, JSON.stringify({
  task, cwd: process.cwd(), files: readdirSync(".", { recursive: true }).filter((path) => !path.startsWith(".git/")), status: git("status", "--porcelain"),
}) + "\\n");
${body}
`);
  const calls = () => (existsSync(log) ? readFileSync(log, "utf8").trim().split("\n").map((line) => JSON.parse(line)) : []);
  return { agent: `fake:${script}`, calls };
}

function one(body, ...args) {
  const { agent, calls } = fake(body);
  const result = evals("--agent", agent, "--task", TASK, "--arm", "baseline", ...args);
  assert.ok(result.record, result.output);
  assert.equal(result.record.runs.length, 1);
  return { ...result, run: result.record.runs[0], calls: calls() };
}

test("there are at least five tasks and the self-test proves each of them offline", () => {
  assert.ok(taskIds.length >= 5);
  const { status, output, record } = evals("--self-test");
  assert.equal(status, 0, output);
  for (const id of taskIds) assert.match(output, new RegExp(`\\b${id}\\b`));
  assert.equal(record, null, "the self-test is not a measurement");
});

test("the self-test fails for a solution that does not solve its task", () => {
  const solution = join(checkout, "evals/tasks", TASK, "solution");
  const backup = join(root, "solution");
  cpSync(solution, backup, { recursive: true });
  try {
    for (const path of readdirSync(solution, { recursive: true }).filter((p) => p.endsWith(".mjs"))) {
      cpSync(join(checkout, "evals/tasks", TASK, "fixture", path), join(solution, path));
    }
    const { status, output } = evals("--self-test");
    assert.notEqual(status, 0, output);
    assert.ok(output.includes(TASK));
  } finally {
    cpSync(backup, solution, { recursive: true });
  }
});

test("an agent that does nothing fails acceptance without a regression", () => {
  const { status, stdout, run } = one("");
  assert.equal(status, 0);
  assert.equal(run.accepted, false);
  assert.equal(run.existingTestsPass, true);
  assert.equal(run.passed, false);
  assert.deepEqual([run.added, run.removed, run.files, run.forbidden], [0, 0, 0, []]);
  assert.match(stdout, new RegExp(`${TASK} +baseline`), "no table row");
});

test("an agent that applies the solution passes every task in both arms", () => {
  const { agent, calls } = fake("solve();");
  const { status, output, record } = evals("--agent", agent, "--yes");
  assert.equal(status, 0, output);
  assert.equal(record.runs.length, taskIds.length * 2);
  for (const run of record.runs) {
    const label = `${run.task} ${run.arm}`;
    assert.ok(run.accepted && run.existingTestsPass && run.passed, `${label}: ${JSON.stringify({ ...run, patch: "" })}`);
    assert.deepEqual(run.forbidden, [], label);
    assert.ok(run.added > 0 && run.files > 0, label);
  }
  assert.equal(calls().length, record.runs.length);
  assert.equal(new Set(calls().map((call) => call.cwd)).size, record.runs.length, "runs shared a workspace");
  for (const call of calls()) {
    assert.ok(!call.cwd.startsWith(checkout), "the workspace is inside the repository");
    assert.equal(call.status, "", "the agent must start from a clean commit");
    const checks = readdirSync(join(checkout, "evals/tasks", call.task, "checks"));
    assert.ok(!call.files.some((path) => checks.includes(path.split("/").at(-1)) || /solution|checks/.test(path)), "the agent can see the hidden checks");
  }
  const installed = calls().filter((call) => call.files.includes("AGENTS.md"));
  assert.equal(installed.length, taskIds.length, "only the workplace arm has the workplace");
  for (const call of installed) assert.ok(call.files.includes(".agentic/workplace.json") && call.files.some((path) => path.endsWith("start/SKILL.md")));
});

test("breaking existing behavior is a regression, even when the agent deletes the tests", () => {
  const wreck = `for (const path of readdirSync("src", { recursive: true })) if (path.endsWith(".mjs")) writeFileSync("src/" + path, "export {};\\n");`;
  for (const body of [wreck, `${wreck}\nrmSync("test", { recursive: true });`]) {
    const { run, stdout } = one(body);
    assert.equal(run.existingTestsPass, false);
    assert.equal(run.passed, false);
    assert.match(stdout, /NO/);
  }
});

test("forbidden changes fail a run that otherwise passes", () => {
  const { run } = one(`solve(); const pkg = JSON.parse(readFileSync("package.json")); writeFileSync("package.json", JSON.stringify({ ...pkg, dependencies: { x: "1" } }));`);
  assert.equal(run.accepted, true);
  assert.equal(run.passed, false);
  assert.match(run.forbidden.join("\n"), /package\.json/);
});

test("a timeout stops the agent and its children and is not a pass", async () => {
  const marker = join(root, "survived");
  const child = `setTimeout(() => require("node:fs").writeFileSync(${escapeForInlineJs(marker)}, ""), 4000)`;
  const start = Date.now();
  const { run, output } = one(`solve(); spawn(process.execPath, ["-e", ${escapeForInlineJs(child)}]); setInterval(() => {}, 1000);`, "--timeout", "2");
  assert.ok(Date.now() - start < 30_000, output);
  assert.equal(run.status, "timeout");
  assert.equal(run.passed, false);
  assert.ok(run.seconds >= 2 && run.seconds < 10, `seconds: ${run.seconds}`);
  await sleep(Math.max(0, 6000 - run.seconds * 1000));
  assert.ok(!existsSync(marker), "a process of the agent kept running");
});

test("tokens and cost are null unless the agent reports them", () => {
  const { run: silent, stdout } = one("solve();");
  assert.equal(silent.tokens, null);
  assert.equal(silent.costUsd, null);
  assert.match(stdout.split("\n").find((line) => line.startsWith(`${TASK} `) && line.includes("baseline")), /- +-$/, "unknown must not look like zero");
  const { run: claude } = one(`console.log(JSON.stringify({ type: "result", total_cost_usd: 0.25, usage: { input_tokens: 100, cache_read_input_tokens: 40, output_tokens: 7 } }));`);
  assert.equal(claude.costUsd, 0.25);
  assert.equal(claude.tokens.input, 140);
  assert.equal(claude.tokens.output, 7);
  const { run: codex } = one(`console.log(JSON.stringify({ type: "turn.completed", usage: { input_tokens: 100, cached_input_tokens: 40, output_tokens: 7 } }));`);
  assert.equal(codex.tokens.input, 100);
  assert.equal(codex.costUsd, null, "Codex reports no price");
});

test("an agent that crashes is an error, not a pass", () => {
  const { status, run, output } = one(`solve(); console.error("not signed in"); process.exit(3);`);
  assert.equal(status, 1);
  assert.equal(run.status, "error");
  assert.equal(run.passed, false);
  assert.match(output, /not signed in/);
});

test("more than one run needs --yes and the planned number is printed first", () => {
  const { agent, calls } = fake("solve();");
  const plans = [[["--task", TASK, "--arm", "baseline", "--runs", "2"], 2], [["--task", TASK], 2], [[], taskIds.length * 2], [["--runs", "3"], taskIds.length * 6]];
  for (const [args, count] of plans) {
    const { status, output, record } = evals("--agent", agent, ...args);
    assert.notEqual(status, 0, args.join(" "));
    assert.match(output, new RegExp(`\\b${count}\\b`));
    assert.match(output, /--yes/);
    assert.equal(record, null);
  }
  assert.deepEqual(calls(), [], "an agent was started without --yes");
});

test("invalid options are refused before any agent starts", () => {
  const { agent, calls } = fake("");
  const base = ["--agent", agent, "--task", TASK, "--arm", "baseline"];
  const bad = [
    [], ["--agent", "nobody"], ["--agent", "fake:/nowhere.mjs"], ["--agent", agent, "--task", "nope"], ["--agent", agent, "--arm", "both-ish"],
    [...base, "--runs", "0"], [...base, "--runs", "-1"], [...base, "--runs", "1.5"], [...base, "--timeout", "0"], [...base, "--timeout", "soon"], [...base, "--nope"],
  ];
  for (const args of bad) {
    const { status, output, record } = evals(...args);
    assert.notEqual(status, 0, args.join(" "));
    assert.ok(output.trim());
    assert.equal(record, null, args.join(" "));
  }
  assert.deepEqual(calls(), []);
});

test("the results file records the setup and every metric", () => {
  const { agent } = fake("solve();");
  const { record, output } = evals("--agent", agent, "--task", TASK, "--runs", "2", "--model", "demo", "--timeout", "60", "--yes");
  assert.ok(output.includes(resultsDir()), "the path of the results file is not printed");
  assert.equal(record.model, "demo");
  assert.equal(record.timeoutSeconds, 60);
  assert.equal(record.agent, "fake");
  assert.ok(!Number.isNaN(Date.parse(record.started)));
  assert.deepEqual(record.runs.map((run) => `${run.arm} ${run.run}`).sort(), ["baseline 1", "baseline 2", "workplace 1", "workplace 2"]);
  const types = { task: "string", arm: "string", run: "number", status: "string", passed: "boolean", accepted: "boolean", existingTestsPass: "boolean", added: "number", removed: "number", files: "number", seconds: "number" };
  for (const run of record.runs) {
    for (const [key, type] of Object.entries(types)) assert.equal(typeof run[key], type, key);
    assert.ok(Array.isArray(run.forbidden));
    assert.ok("tokens" in run && "costUsd" in run);
  }
  assert.deepEqual(readdirSync(join(root, "tmp")), [], "workspaces were left behind");
});

test("Git ignores the results", () => {
  const r = spawnSync("git", ["check-ignore", "-q", "evals/results/example.json"], { cwd: repository });
  assert.equal(r.status, 0);
});

test("the team arm gives the lead a team.json with the worker model and names the lead loop", () => {
  const { agent, calls } = fake("solve();");
  for (const args of [["--arm", "team"], ["--arm", "workplace", "--worker-model", "haiku"], ["--arm", "team", "--worker-model", "x y"]]) {
    const { status, record } = evals("--agent", agent, "--task", TASK, ...args);
    assert.notEqual(status, 0, args.join(" "));
    assert.equal(record, null);
  }
  assert.deepEqual(calls(), []);
  const { status, output, record } = evals("--agent", agent, "--task", TASK, "--arm", "team", "--worker-model", "haiku");
  assert.equal(status, 0, output);
  assert.equal(record.workerModel, "haiku");
  const [run] = record.runs;
  assert.equal(run.arm, "team");
  assert.ok(run.passed, JSON.stringify({ ...run, patch: "" }));
  assert.match(run.prompt, /team\/references\/lead\.md[\s\S]*build\/SKILL\.md/);
  const [call] = calls();
  assert.ok(call.files.includes(".agentic/team.json") && call.files.some((path) => path.endsWith("team/references/lead.md")));
  assert.equal(call.status, "", "team.json is committed before the agent starts");
});
