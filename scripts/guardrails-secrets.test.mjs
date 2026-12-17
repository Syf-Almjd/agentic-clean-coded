import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { assertHidden, each, edits, fixture, patch, secrets, shell, snapshot, write } from "./guardrails-helpers.mjs";

const KEY = secrets["GitHub token"];
const line = (value) => `const token = "${value}";\n`;
const commit = (project, command = 'git commit -m "add config"') => shell.claude(command, project);

function assertBlocked(result, place, value, label) {
  assert.equal(result.status, 2, `${label}: exit ${result.status} ${result.stderr}`);
  assert.ok(result.stderr.includes(place), `${label}: expected ${place} in: ${result.stderr}`);
  assertHidden(result.output, value, label);
}

test("a staged secret of every kind blocks the commit and is never printed", async (t) => {
  const { project, git, guard } = fixture(t);
  // One at a time: the index is shared.
  for (const [kind, value] of Object.entries(secrets)) {
    write(project, "src/config.js", `// one\n// two\n${value.includes("\n") ? value + "\n" : line(value)}`);
    git("add", "src/config.js");
    const before = snapshot(project);
    const status = git("status", "--porcelain");
    assertBlocked(await guard(commit(project)), "src/config.js:3", value, kind);
    assert.deepEqual(snapshot(project), before);
    assert.equal(git("status", "--porcelain"), status);
  }
});

test("every agent's shell shape scans the commit", async (t) => {
  const { project, git, guard } = fixture(t);
  write(project, "a.js", line(KEY));
  git("add", "a.js");
  await each(Object.entries(shell), async ([agent, shape]) => {
    assertBlocked(await guard(shape("git commit -m x", project)), "a.js:1", KEY, agent);
  });
});

test("the reported line is the line in the file, not in the diff", async (t) => {
  const { project, git, guard, commitAll } = fixture(t);
  const lines = Array.from({ length: 40 }, (_, i) => `// ${i + 1}`);
  write(project, "src/long name.js", lines.join("\n") + "\n");
  commitAll();
  lines[2] = "// changed";
  lines[30] = line(KEY).trim();
  write(project, "src/long name.js", lines.join("\n") + "\n");
  git("add", "-A");
  assertBlocked(await guard(commit(project)), "src/long name.js:31", KEY, "second hunk");
});

test("commands that stage and commit also scan the working tree", async (t) => {
  const { project, guard } = fixture(t);
  write(project, "new.js", line(KEY)); // untracked
  await each([
    "git add . && git commit -m x", "git add -A && git commit -m x", "git add --all; git commit -m x", "git add new.js && git commit -m x",
    "git add .\ngit commit -m x", "cd . && git add . && git commit -m x", "git stage . && git commit -m x",
  ], async (command) => assertBlocked(await guard(commit(project, command)), "new.js:1", KEY, command));
});

test("commit -a and commit with a path scan modified tracked files", async (t) => {
  const { project, guard } = fixture(t);
  write(project, "src/app.js", `export const a = 1;\n${line(KEY)}`);
  await each([
    "git commit -am x", "git commit -a -m x", "git commit --all -m x", "git commit -m x src/app.js", "git add -u && git commit -m x",
    "git add src && git commit -m x",
  ], async (command) => assertBlocked(await guard(commit(project, command)), "src/app.js:2", KEY, command));
});

test("secrets that the command would not commit do not block it", async (t) => {
  const { project, git, guard, commitAll } = fixture(t);
  write(project, ".gitignore", ".env\n");
  commitAll();
  write(project, ".env", `TOKEN=${KEY}\n`); // ignored
  write(project, "scratch.js", line(KEY)); // untracked
  write(project, "ok.js", "export const ok = 1;\n");
  git("add", "ok.js");
  await each(["git commit -m x", "git commit -am x", "git add ok.js && git commit -m x", "git add .", "git status"], async (command) => {
    const r = await guard(commit(project, command));
    assert.equal(r.status, 0, `${command}: ${r.stderr}`);
  });
  rmSync(join(project, "scratch.js"));
  const r = await guard(commit(project, "git add . && git commit -m x"));
  assert.equal(r.status, 0, `ignored files are never staged by git add: ${r.stderr}`);
});

test("removing a committed secret is allowed", async (t) => {
  const { project, git, guard, commitAll } = fixture(t);
  write(project, "a.js", line(KEY));
  commitAll();
  write(project, "a.js", "const token = process.env.TOKEN;\n");
  git("add", "-A");
  const r = await guard(commit(project));
  assert.equal(r.status, 0, r.stderr);
});

test("the first commit of a repository is scanned", async (t) => {
  const { project, git, guard } = fixture(t);
  rmSync(join(project, ".git"), { recursive: true });
  git("init", "-q", "-b", "main");
  write(project, "a.js", line(KEY));
  git("add", "a.js");
  assertBlocked(await guard(commit(project)), "a.js:1", KEY, "unborn branch");
});

const placeholders = [
  "AWS_ACCESS_KEY_ID=your-access-key-id", "AWS_SECRET_ACCESS_KEY=", "GITHUB_TOKEN=gh" + "p_" + "x".repeat(36), "GITHUB_TOKEN=gh" + "p_your_token",
  "SLACK_BOT_TOKEN=xo" + "xb-your-token", "STRIPE_SECRET_KEY=sk" + "_live_...", "STRIPE_TEST=sk" + "_test_" + "abc123", "OPENAI_API_KEY=sk-...",
  "ANTHROPIC_API_KEY=<your key>", "GOOGLE_API_KEY=${GOOGLE_API_KEY}", "DATABASE_URL=postgres://user:password@localhost:5432/app", "",
].join("\n");

test("placeholders pass in commits and edits", async (t) => {
  const { project, git, guard } = fixture(t);
  write(project, ".env.example", placeholders);
  git("add", "-A");
  const r = await guard(commit(project));
  assert.equal(r.status, 0, r.stderr);
  await each(Object.entries(edits), async ([tool, shape]) => {
    const edit = await guard(shape(".env.example", placeholders));
    assert.equal(edit.status, 0, `${tool}: ${edit.stderr}`);
  });
});

test("every edit tool blocks a new secret before it is written", async (t) => {
  const { project, guard } = fixture(t);
  const before = snapshot(project);
  const cases = Object.entries(edits).flatMap(([tool, shape]) => Object.entries(secrets).map(([kind, value]) => [`${tool}, ${kind}`, shape, value]));
  await each(cases, async ([label, shape, value]) => {
    assertBlocked(await guard(shape(join(project, "src/app.js"), `// first\n${value}\n`)), "src/app.js", value, label);
  });
  const write3 = await guard(edits["claude Write"](join(project, "src/app.js"), `// 1\n// 2\n${line(KEY)}`));
  assertBlocked(write3, "src/app.js:3", KEY, "Write line number");
  assert.deepEqual(snapshot(project), before);
});

test("edits that only take a secret out are allowed", async (t) => {
  const { guard } = fixture(t);
  const cases = [
    { tool_name: "Edit", tool_input: { file_path: "src/app.js", old_string: line(KEY), new_string: "const token = env.TOKEN;\n" } },
    { tool_name: "apply_patch", tool_input: { command: patch("*** Update File: src/app.js", "@@", `-${line(KEY).trim()}`, "+const token = env.TOKEN;") } },
  ];
  await each(cases, async (input) => {
    const r = await guard(input);
    assert.equal(r.status, 0, `${input.tool_name}: ${r.stderr}`);
  });
});

test("a secret in a later file of a patch is found and named", async (t) => {
  const { guard } = fixture(t);
  const command = patch("*** Update File: README.md", "@@", "-old", "+new", "*** Add File: src/key.js", `+${line(KEY).trim()}`);
  assertBlocked(await guard({ tool_name: "apply_patch", tool_input: { command } }), "src/key.js", KEY, "second file");
});

test("binary and very large files are skipped with a note", async (t) => {
  const { project, git, guard } = fixture(t);
  write(project, "image.bin", Buffer.concat([Buffer.from([0, 1, 2, 0]), Buffer.from(KEY)]));
  git("add", "-A");
  const binary = await guard(commit(project));
  assert.equal(binary.status, 0, binary.stderr);
  assert.match(binary.output, /image\.bin/, "no note about the skipped binary file");
  git("rm", "-qf", "--cached", "image.bin");
  rmSync(join(project, "image.bin"));
  write(project, "bundle.txt", "x\n".repeat(600 * 1024) + KEY + "\n");
  git("add", "-A");
  const large = await guard(commit(project));
  assert.equal(large.status, 0, large.stderr);
  assert.match(large.output, /bundle\.txt/, "no note about the skipped large file");
  // A skipped file must not hide a secret in the next one.
  write(project, "z.js", line(KEY));
  git("add", "-A");
  assertBlocked(await guard(commit(project)), "z.js:1", KEY, "after a skipped file");
});
