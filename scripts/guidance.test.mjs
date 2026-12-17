// A project's own AGENTS.md and CLAUDE.md stay theirs. Setup offers what they lack and never edits them.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { append, fixture, manifest, read, repository } from "./test-helpers.mjs";

const snippet = ".agentic/agents-to-merge.md";
const template = () => read(repository, "template/AGENTS.md");
const section = (text = template()) => text.slice(text.indexOf("## Working with the user"));
const ownPolicy = "# Our rules\r\n\r\n- Keep it small.\r\n";

for (const args of [[], ["--workflow", "codex"], ["--integration", "claude"]]) {
  test("an existing AGENTS.md gets the user section as a snippet to merge: " + (args.join(" ") || "guidance only"), (t) => {
    const { project, adopt } = fixture(t);
    writeFileSync(join(project, "AGENTS.md"), ownPolicy);
    const output = adopt(...args);
    assert.equal(read(project, "AGENTS.md"), ownPolicy);
    assert.equal(read(project, snippet), section());
    assert.ok(output.split("\n").includes("MERGE " + snippet + " into AGENTS.md"), output);
    if (args.length) assert.ok(snippet in manifest(project).files);
  });
}

test("no snippet when AGENTS.md is ours or already has the section", (t) => {
  const fresh = fixture(t);
  assert.doesNotMatch(fresh.adopt("--workflow", "claude"), /MERGE|agents-to-merge/);
  const merged = fixture(t);
  writeFileSync(join(merged.project, "AGENTS.md"), (ownPolicy + "\n" + section()).replaceAll("\n", "\r\n"));
  assert.doesNotMatch(merged.adopt("--workflow", "claude"), /MERGE|agents-to-merge/);
});

test("after merging, an update offers the snippet again only when the section changed", (t) => {
  const { project, adopt, release } = fixture(t);
  writeFileSync(join(project, "AGENTS.md"), ownPolicy);
  adopt("--workflow", "claude");
  append(project, "AGENTS.md", "\n" + read(project, snippet));
  rmSync(join(project, snippet));
  const same = release();
  assert.doesNotMatch(same.adopt("--update"), /agents-to-merge/);
  assert.ok(!(snippet in manifest(project).files), "a merged snippet is no longer tracked");
  const changed = release((dir) => append(dir, "template/AGENTS.md", "- Say thank you.\n"), "99.1.0");
  const output = changed.adopt("--update");
  assert.ok(output.split("\n").includes("CREATE " + snippet), output);
  assert.match(output, /^MERGE \.agentic\/agents-to-merge\.md into AGENTS\.md$/m);
  assert.equal(read(project, snippet), section(read(changed.dir, "template/AGENTS.md")));
  assert.match(read(project, "AGENTS.md"), /^# Our rules/);
});

test("a snippet deleted without merging stays deleted until the section changes", (t) => {
  const { project, adopt, release } = fixture(t);
  writeFileSync(join(project, "AGENTS.md"), ownPolicy);
  adopt("--workflow", "codex");
  rmSync(join(project, snippet));
  assert.match(release().adopt("--update"), /KEEP \.agentic\/agents-to-merge\.md \(deleted locally\)/);
});

test("Claude Code projects with a CLAUDE.md are told to import AGENTS.md", (t) => {
  const note = /^NOTE claude: .*@AGENTS\.md/m;
  const plain = fixture(t);
  writeFileSync(join(plain.project, "CLAUDE.md"), "Team preferences\n");
  assert.match(plain.adopt("--workflow", "claude"), note);
  assert.equal(read(plain.project, "CLAUDE.md"), "Team preferences\n");
  const local = fixture(t);
  writeFileSync(join(local.project, "CLAUDE.local.md"), "mine\n");
  assert.match(local.adopt("--workflow", "claude"), note);
  const imported = fixture(t);
  writeFileSync(join(imported.project, "CLAUDE.md"), "@AGENTS.md\n\nTeam preferences\n");
  assert.doesNotMatch(imported.adopt("--workflow", "claude"), note);
  const codex = fixture(t);
  writeFileSync(join(codex.project, "CLAUDE.md"), "Team preferences\n");
  assert.doesNotMatch(codex.adopt("--workflow", "codex"), note);
});

test("doctor names a waiting snippet, a missing section and a missing CLAUDE.md import", (t) => {
  const { project, adopt } = fixture(t);
  const doctor = () => spawnSync(process.execPath, [join(project, ".claude/skills/doctor/scripts/doctor.mjs"), project], { encoding: "utf8" })
    .stdout.split("\n").filter((line) => line.includes(" instructions: "));
  writeFileSync(join(project, "AGENTS.md"), ownPolicy);
  writeFileSync(join(project, "CLAUDE.md"), "Team preferences\n");
  adopt("--workflow", "claude");
  assert.deepEqual(doctor().map((line) => line.split(":")[0]), ["WARN instructions", "WARN instructions"]);
  assert.match(doctor()[0], /agents-to-merge\.md is waiting/);
  rmSync(join(project, snippet));
  assert.match(doctor()[0], /no "Working with the user" section/);
  append(project, "AGENTS.md", "\n" + section());
  writeFileSync(join(project, "CLAUDE.md"), "@AGENTS.md\n\nTeam preferences\n");
  assert.deepEqual(doctor(), ["OK instructions: the agent loads AGENTS.md with the user section"]);
});
