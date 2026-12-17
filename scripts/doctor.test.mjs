// Each test starts from a healthy project built by hand, breaks one thing and reads the report.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { cleanEnv, copyGuardrails, guardrails, snapshot, write } from "./guardrails-helpers.mjs";

const doctor = fileURLToPath(new URL("../workflow/doctor/scripts/doctor.mjs", import.meta.url));
const template = fileURLToPath(new URL("../template/.agentic/context.md", import.meta.url));
const folders = { claude: ".claude", codex: ".agents", copilot: ".github" };
const hooks = { claude: ".claude/settings.json", codex: ".codex/hooks.json", copilot: ".github/hooks/agentic.json" };
const skill = (name, extra = "") => `---\nname: ${name}\ndescription: Does the ${name} step.\n---\n\n${extra}Do it.\n`;
const daysAgo = (days) => new Date(Date.now() - days * 86_400_000);
const stamp = (date) => date.toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");

const context = `# Project context

- Entry point: \`src/app.js\`, tests in \`test/\`. See [the guide](../docs/guide.md#setup) and [Node](https://nodejs.org/api/).
- Run \`npm test\` from the root. The API answers on \`https://example.com/v1/users\`.
- Keep the \`--json\` flag stable for scripts.
`;

function fixture(t, { agent = "claude", guard = true, tools = {} } = {}) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "doctor-")));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const [project, home, bin] = ["my project", "home", "bin"].map((name) => join(root, name));
  for (const dir of [project, home, bin]) mkdirSync(dir);
  const skills = `${folders[agent]}/skills`;
  const files = { "AGENTS.md": "# Working here\n\nSee [context](.agentic/context.md).\n\n## Working with the user\n\n- Plain words.\n" };
  for (const name of ["start", "plan", "doctor"]) files[`${skills}/${name}/SKILL.md`] = skill(name);
  for (const [path, body] of Object.entries(files)) write(project, path, body);
  write(project, ".agentic/context.md", context);
  write(project, "src/app.js", "export const a = 1;\n");
  write(project, "test/app.test.js", "// tests\n");
  write(project, "docs/guide.md", "# Guide\n\n## Setup\n");
  write(project, ".agentic/lessons.md", "- 2026-12-01 [tests] Mocked the clock → inject it (seen: 2)\n");
  if (guard) {
    copyGuardrails(project);
    write(project, ".agentic/guardrails/config.json", JSON.stringify({ test: "npm test", testTimeoutSeconds: 300, allow: [] }));
    write(project, hooks[agent], readFileSync(join(guardrails, `hooks.${agent}.json`)));
    files[hooks[agent]] = "";
    for (const name of readdirSync(join(project, ".agentic/guardrails"))) if (name !== "config.json") files[`.agentic/guardrails/${name}`] = "";
  }
  const hash = (path) => createHash("sha256").update(readFileSync(join(project, path))).digest("hex");
  const manifest = {
    source: "https://github.com/Syf-Almjd/agentic-clean-coded", version: "0.5.0", agent, mode: "workflow", guardrails: guard, style: null, tools,
    files: Object.fromEntries(Object.keys(files).sort().map((path) => [path, hash(path)])),
  };
  const save = (change = {}) => write(project, ".agentic/workplace.json", JSON.stringify({ ...manifest, ...change }, null, 2) + "\n");
  save();

  // Runs with writes and network denied by Node, so a forbidden action fails instead of going unnoticed.
  function run({ status, cwd = project, args = [project] } = {}) {
    const before = [snapshot(project), snapshot(home)];
    const r = spawnSync(process.execPath, ["--permission", "--allow-fs-read=*", doctor, ...args], {
      cwd, env: cleanEnv(home, { PATH: `${bin}:/usr/bin:/bin` }), encoding: "utf8", timeout: 20_000,
    });
    const output = r.stdout + r.stderr;
    assert.ifError(r.error);
    assert.deepEqual([snapshot(project), snapshot(home)], before, "doctor changed files");
    const lines = r.stdout.split("\n").filter(Boolean);
    assert.ok(lines.length, `no report: ${output}`);
    for (const line of lines) assert.match(line, /^(OK|WARN|FAIL) [\w.:/-]+: \S/, "unexpected line format");
    assert.equal(r.status, lines.some((line) => line.startsWith("FAIL ")) ? 1 : 0, `exit code does not match the report:\n${output}`);
    if (status !== undefined) assert.equal(r.status, status, output);
    const problems = lines.filter((line) => !line.startsWith("OK "));
    return { lines, problems, output };
  }
  function healthy() {
    const { problems, output } = run({ status: 0 });
    assert.deepEqual(problems, [], output);
  }
  // Exactly the broken thing is reported: at least one line matches and no line is about something else.
  function reports(pattern, { level = "(WARN|FAIL)", status } = {}) {
    const { problems, output } = run({ status });
    const hits = problems.filter((line) => new RegExp(`^${level} `).test(line) && pattern.test(line));
    assert.ok(hits.length, `expected ${level} ${pattern} in:\n${output}`);
    assert.deepEqual(problems.filter((line) => !pattern.test(line)), [], "unrelated problems");
    return hits;
  }
  return { root, project, home, bin, skills, manifest, save, run, healthy, reports };
}

for (const agent of Object.keys(folders)) {
  test(`a healthy ${agent} project has no warnings, with or without guardrails`, (t) => {
    fixture(t, { agent }).healthy();
    fixture(t, { agent, guard: false }).healthy();
  });
}

test("the project root defaults to the current directory", (t) => {
  const { project, run } = fixture(t);
  assert.deepEqual(run({ args: [], cwd: project }).lines, run().lines);
});

test("missing files fail, edited files are only counted", (t) => {
  const { project, skills, reports, run } = fixture(t);
  write(project, `${skills}/plan/SKILL.md`, skill("plan", "Our own step first. "));
  const { problems, lines } = run({ status: 0 });
  assert.deepEqual(problems, []);
  assert.ok(lines.some((line) => /^OK /.test(line) && /\b1\b/.test(line) && /edited/i.test(line)), lines.join("\n"));
  rmSync(join(project, "AGENTS.md"));
  reports(/AGENTS\.md/, { level: "FAIL", status: 1 });
});

test("a damaged or unsafe manifest fails without following its paths", (t) => {
  const { root, project, manifest, save, run } = fixture(t);
  writeFileSync(join(root, "outside.txt"), "private\n");
  const bad = { "not JSON": "{ oops", "a list": "[]", "null": "null", "no files": JSON.stringify({ ...manifest, files: undefined }) };
  for (const [label, body] of Object.entries(bad)) {
    write(project, ".agentic/workplace.json", body);
    const { problems } = run({ status: 1 });
    assert.ok(problems.some((line) => /^FAIL .*(manifest|workplace\.json)/.test(line)), label);
  }
  for (const path of ["../outside.txt", join(root, "outside.txt"), "..\\outside.txt", ".claude/../../outside.txt"]) {
    save({ files: { ...manifest.files, [path]: "0".repeat(64) } });
    run({ status: 1 });
  }
});

test("a project without a manifest still gets a report", (t) => {
  const { project, run } = fixture(t, { guard: false });
  rmSync(join(project, ".agentic/workplace.json"));
  run();
});

test("context.md problems are named", (t) => {
  const { project, reports } = fixture(t);
  const set = (extra) => write(project, ".agentic/context.md", context + extra);
  set("- Worker: `src/gone.js`\n");
  assert.match(reports(/src\/gone\.js/)[0], /context/i);
  set("- See [old docs](../docs/gone.md#intro).\n");
  reports(/docs\/gone\.md/);
  set("\n{{PROJECT_HINTS}}\n");
  reports(/\{\{|placeholder/i);
  rmSync(join(project, ".agentic/context.md"));
  reports(/context\.md/);
});

test("untouched template notes are flagged", (t) => {
  const { project, reports } = fixture(t);
  write(project, ".agentic/context.md", readFileSync(template, "utf8").replace("{{PROJECT_HINTS}}", "- Root files include `AGENTS.md`."));
  reports(/context|notes|template/i);
});

test("invalid skill frontmatter is named", (t) => {
  const { project, skills, reports } = fixture(t, { guard: false });
  const cases = {
    "another name": skill("planning"), "no description": "---\nname: plan\n---\n\nDo it.\n", "no frontmatter": "# Plan\n",
    "empty description": "---\nname: plan\ndescription:\n---\n\nDo it.\n",
  };
  for (const body of Object.values(cases)) {
    write(project, `${skills}/custom-plan/SKILL.md`, body.replace("name: plan\n", "name: custom-plan\n"));
    reports(/custom-plan/);
  }
});

test("block scalars, quotes and Windows line endings are valid frontmatter", (t) => {
  const { project, skills, healthy } = fixture(t, { guard: false });
  write(project, `${skills}/folded/SKILL.md`, '---\nname: "folded"\ndescription: >\n  Folded text\n  over two lines.\n---\n\nDo it.\n');
  write(project, `${skills}/windows/SKILL.md`, skill("windows").replaceAll("\n", "\r\n"));
  healthy();
});

const personal = [
  ["claude", ".claude/skills/plan/SKILL.md"], ["claude", ".claude/commands/plan.md"],
  ["codex", ".agents/skills/plan/SKILL.md"], ["codex", ".codex/skills/plan/SKILL.md"], ["copilot", ".copilot/skills/plan/SKILL.md"],
];
for (const [agent, path] of personal) {
  test(`a personal ~/${path} that shares a project command is flagged`, (t) => {
    const { home, reports, healthy } = fixture(t, { agent });
    write(home, path.replaceAll("plan", "unrelated"), skill("unrelated"));
    healthy();
    write(home, path, skill("plan"));
    reports(/\bplan\b/);
  });
}

test("a project command that shares a skill name is flagged", (t) => {
  const { project, reports } = fixture(t);
  write(project, ".claude/commands/deploy-docs.md", "Deploy the docs.\n");
  write(project, ".claude/commands/plan.md", "Plan it.\n");
  for (const line of reports(/\bplan\b/)) assert.doesNotMatch(line, /deploy-docs/);
});

test("a project skill named ship is reserved in Claude Code only", (t) => {
  const claude = fixture(t);
  write(claude.project, ".claude/skills/ship/SKILL.md", skill("ship"));
  claude.reports(/\bship\b/);
  const codex = fixture(t, { agent: "codex" });
  write(codex.project, ".agents/skills/ship/SKILL.md", skill("ship"));
  codex.healthy();
});

test("more than one design layer is flagged, wherever each one lives", (t) => {
  const { project, home, reports, healthy } = fixture(t);
  const add = (dir, name) => write(dir, `.claude/skills/${name}/SKILL.md`, skill(name));
  add(project, "design-taste-frontend");
  add(project, "taste-skill"); // the same layer under its other name
  healthy();
  add(home, "ui-ux-pro-max");
  const [line] = reports(/ui-ux-pro-max/, { level: "WARN", status: 0 });
  assert.match(line, /taste/);
  assert.match(line, /one/i);
  rmSync(join(home, ".claude"), { recursive: true });
  add(project, "impeccable");
  reports(/impeccable/, { level: "WARN", status: 0 });
});

test("chosen tools that are not installed are named, and found tools are never executed", (t) => {
  const tools = { design: "impeccable", memory: "claude-mem", compression: "headroom" };
  const { root, project, home, bin, run, healthy } = fixture(t, { tools });
  const { problems } = run({ status: 0 });
  for (const tool of Object.values(tools)) assert.equal(problems.filter((line) => line.includes(tool)).length, 1, `${tool}:\n${problems.join("\n")}`);
  assert.equal(problems.length, 3);
  write(project, ".claude/skills/impeccable/SKILL.md", skill("impeccable"));
  mkdirSync(join(home, ".claude-mem"));
  const marker = join(root, "executed");
  writeFileSync(join(bin, "headroom"), `#!/bin/sh\ntouch "${marker}"\n`);
  chmodSync(join(bin, "headroom"), 0o755);
  healthy();
  assert.ok(!existsSync(marker), "doctor executed a tool");
});

test("guardrails that are installed but not finished are flagged", (t) => {
  const { project, reports, manifest, save } = fixture(t);
  const config = (test) => write(project, ".agentic/guardrails/config.json", JSON.stringify({ test, testTimeoutSeconds: 300, allow: [] }));
  config(null);
  reports(/test/i);
  config("npm test");
  write(project, ".agentic/guardrails/hooks-to-merge.json", "{}\n");
  reports(/hooks-to-merge\.json/);
  rmSync(join(project, ".agentic/guardrails/hooks-to-merge.json"));
  const { [hooks.claude]: _, ...files } = manifest.files; // the project had its own settings file
  save({ files });
  write(project, hooks.claude, '{ "permissions": {} }\n');
  reports(/hook|wired|settings\.json/i);
  rmSync(join(project, hooks.claude));
  reports(/hook|wired|settings\.json/i);
});

test("lessons seen three times or more are flagged with their count", (t) => {
  const { project, reports } = fixture(t);
  const file = join(project, ".agentic/lessons.md");
  writeFileSync(file, readFileSync(file, "utf8") + "- 2026-12-02 [ci] Skipped the lint → run it (seen: 3)\n- 2026-12-02 [db] No index → add one (seen: 12)\n");
  assert.match(reports(/lesson/i).join("\n"), /\b2\b/);
});

test("old sleep-eval reports and handoffs are flagged, recent ones are not", (t) => {
  const { project, reports, healthy } = fixture(t);
  const add = (path, days) => {
    write(project, path, `Written: ${daysAgo(days).toISOString()}\n`);
    utimesSync(join(project, path), daysAgo(days), daysAgo(days));
  };
  const report = (days) => add(`.agentic/reports/sleep-eval-${stamp(daysAgo(days))}.md`, days);
  report(1);
  report(12);
  add(".agentic/handoffs/feat-new.md", 12);
  healthy();
  report(16);
  report(40);
  assert.match(reports(/report/i).join("\n"), /\b2\b/);
  rmSync(join(project, ".agentic/reports"), { recursive: true });
  add(".agentic/handoffs/feat-old.md", 16);
  const lines = reports(/handoff/i).join("\n");
  assert.doesNotMatch(lines, /feat-new/);
});

test("symlinked skills and unreadable text do not crash the report", (t) => {
  const { root, project, run } = fixture(t);
  symlinkSync(join(root, "nowhere"), join(project, ".claude/skills/dangling"));
  write(project, ".claude/skills/binary/SKILL.md", Buffer.from([0xff, 0xfe, 0, 1]));
  write(project, ".agentic/guardrails/config.json", "{ oops");
  cpSync(template, join(project, ".agentic/lessons.md"));
  run();
});
