// scripts/adopt.sh <dir> --update, run from simulated later releases.
import assert from "node:assert/strict";
import { chmodSync, existsSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import {
  agents, append, assertManifest, catalog, fixture, hookConfigs, isRoot, manifest, manifestPath, read, repository,
  sha256, snapshot, tree, write,
} from "./test-helpers.mjs";

const current = read(repository, "VERSION").trim();
const upToDate = /^Already up to date\.$/m;
const skill = (name) => `---\nname: ${name}\ndescription: Added in a later release.\n---\nBody\n`;

// The reported differences. The manifest itself is rewritten on every update, so its line is optional.
const changes = (output) => output.split("\n")
  .filter((line) => /^(CREATE|UPDATE|REMOVE|KEEP|VERSION|TOOL) /.test(line) && !line.includes(manifestPath)).sort();

// Previews, applies and repeats one update. The preview must match the result and write nothing.
function update(project, next, expected) {
  const before = snapshot(project);
  const lines = ["VERSION " + current + " -> 99.0.0", ...expected].sort();
  assert.deepEqual(changes(next.adopt("--update", "--dry-run")), lines);
  assert.deepEqual(snapshot(project), before);
  const output = next.adopt("--update");
  assert.deepEqual(changes(output), lines);
  assert.equal(manifest(project).version, "99.0.0");
  const updated = snapshot(project);
  const again = next.adopt("--update");
  assert.deepEqual(snapshot(project), updated);
  if (!expected.some((line) => line.startsWith("KEEP "))) assert.match(again, upToDate);
  return output;
}

for (const [agent, folder] of Object.entries(agents)) {
  test(agent + " update gives the same project as a fresh install of the new release", (t) => {
    const args = ["--workflow", agent, "--guardrails", "--style", "caveman", "--design", "taste"];
    const { project, adopt, release } = fixture(t);
    const fresh = fixture(t);
    adopt(...args);
    const edit = (dir) => {
      append(dir, "workflow/plan/SKILL.md", "\nNew advice.\n");
      append(dir, "workflow/ship/SKILL.md", "\nNew advice.\n");
      append(dir, "workflow/caveman/SKILL.md", "\nNew advice.\n");
      append(dir, "template/AGENTS.md", "\nNew guidance.\n");
      append(dir, "guardrails/guard.mjs", "\n// New rule.\n");
      append(dir, `guardrails/hooks.${agent}.json`, "\n");
      append(dir, `speckit/${agent}/specify/templates/spec-template.md`, "\nNew section.\n");
      append(dir, `speckit/${agent}/specify/scripts/bash/create-new-feature.sh`, "\n# New comment\n");
      rmSync(join(dir, "workflow/research"), { recursive: true });
      rmSync(join(dir, "workflow/build/references/mocking.md"));
      write(dir, "workflow/extra/SKILL.md", skill("extra"));
      write(dir, "workflow/start/references/new.md", "new reference\n");
    };
    const ship = agent === "claude" ? "deliver" : "ship";
    update(project, release(edit), [
      ...["plan", ship, "caveman"].map((name) => `UPDATE ${folder}/skills/${name}/SKILL.md`),
      "UPDATE AGENTS.md", "UPDATE .agentic/guardrails/guard.mjs", "UPDATE " + hookConfigs[agent],
      "UPDATE .specify/templates/spec-template.md", "UPDATE .specify/scripts/bash/create-new-feature.sh",
      `REMOVE ${folder}/skills/research/SKILL.md`, `REMOVE ${folder}/skills/build/references/mocking.md`,
      `CREATE ${folder}/skills/extra/SKILL.md`, `CREATE ${folder}/skills/start/references/new.md`,
    ]);
    fresh.release(edit).adopt(...args);
    // Covers modes, emptied folders and the rewritten manifest.
    assert.deepEqual(snapshot(project), snapshot(fresh.project));
    assertManifest(project, { version: "99.0.0", agent, guardrails: true, style: "caveman", tools: { design: "taste" } });
  });
}

test("locally edited, deleted and foreign files are kept with their recorded state", (t) => {
  const { project, adopt, release } = fixture(t);
  const base = ".claude/skills/";
  adopt("--workflow", "claude");
  const recorded = manifest(project).files;
  append(project, base + "plan/SKILL.md", "my edit\n");
  append(project, base + "research/SKILL.md", "my edit\n");
  append(project, "AGENTS.md", "my edit\n");
  rmSync(join(project, base + "review/SKILL.md"));
  rmSync(join(project, base + "start"), { recursive: true });
  write(project, base + "extra/SKILL.md", "my own skill");
  const next = release((dir) => {
    for (const name of ["plan", "review", "start"]) append(dir, `workflow/${name}/SKILL.md`, "\nNew advice.\n");
    append(dir, "template/AGENTS.md", "\nNew guidance.\n");
    rmSync(join(dir, "workflow/research"), { recursive: true });
    write(dir, "workflow/extra/SKILL.md", skill("extra"));
  });
  const deleted = [base + "review/SKILL.md", ...Object.keys(recorded).filter((path) => path.startsWith(base + "start/"))];
  const edited = [base + "plan/SKILL.md", base + "research/SKILL.md", "AGENTS.md"];
  const before = snapshot(project).filter(([path]) => path !== manifestPath);
  update(project, next, [
    ...edited.map((path) => `KEEP ${path} (edited locally)`),
    ...deleted.map((path) => `KEEP ${path} (deleted locally)`),
    `KEEP ${base}extra/SKILL.md (not ours)`,
  ]);
  assert.deepEqual(snapshot(project).filter(([path]) => path !== manifestPath), before);
  const { files } = manifest(project);
  for (const path of [...edited, ...deleted]) assert.equal(files[path], recorded[path], path);
  assert.ok(!(base + "extra/SKILL.md" in files));
});

test("a file that already equals the new version is recorded without a line", (t) => {
  const { project, adopt, release } = fixture(t);
  adopt("--workflow", "codex");
  const next = release((dir) => {
    append(dir, "workflow/plan/SKILL.md", "\nNew advice.\n");
    write(dir, "workflow/extra/SKILL.md", skill("extra"));
  });
  append(project, ".agents/skills/plan/SKILL.md", "\nNew advice.\n");
  write(project, ".agents/skills/extra/SKILL.md", skill("extra"));
  update(project, next, []);
  assertManifest(project, { version: "99.0.0", agent: "codex" });
});

test("removing a shipped skill keeps the user's files beside it", (t) => {
  const { project, adopt, release } = fixture(t);
  adopt("--workflow", "copilot");
  write(project, ".github/skills/research/mine.md", "mine");
  update(project, release((dir) => rmSync(join(dir, "workflow/research"), { recursive: true })), [
    "REMOVE .github/skills/research/SKILL.md",
  ]);
  assert.deepEqual(tree(join(project, ".github/skills/research")), ["mine.md"]);
});

test("context.md and the guardrails config are never updated", (t) => {
  const { project, adopt, release } = fixture(t);
  adopt("--workflow", "claude", "--guardrails");
  // One is edited and one is as installed. Neither may change.
  writeFileSync(join(project, ".agentic/context.md"), "our notes");
  const config = read(project, ".agentic/guardrails/config.json");
  const output = update(project, release((dir) => {
    append(dir, "template/.agentic/context.md", "\nNew hint.\n");
    write(dir, "guardrails/config.json", '{ "test": "new default" }\n');
  }), []);
  assert.doesNotMatch(output, /config\.json|^\w+ \.agentic\/context\.md/m);
  assert.equal(read(project, ".agentic/context.md"), "our notes");
  assert.equal(read(project, ".agentic/guardrails/config.json"), config);
  assertManifest(project, { version: "99.0.0", agent: "claude", guardrails: true });
});

test("a new hook release updates the merge snippet and leaves the user's hook config alone", (t) => {
  const { project, adopt, release } = fixture(t);
  write(project, ".claude/settings.json", '{"mine": true}');
  adopt("--workflow", "claude", "--guardrails");
  const snippet = ".agentic/guardrails/hooks-to-merge.json";
  const next = release((dir) => append(dir, "guardrails/hooks.claude.json", "\n"));
  const output = next.adopt("--update");
  assert.ok(output.split("\n").includes("UPDATE " + snippet), output);
  assert.equal(read(project, snippet), read(next.dir, "guardrails/hooks.claude.json"));
  assert.equal(read(project, ".claude/settings.json"), '{"mine": true}');
  assert.ok(!(".claude/settings.json" in manifest(project).files));
});

test("a Spec Kit installation that was never ours is skipped", (t) => {
  const { project, adopt, release } = fixture(t);
  write(project, ".specify/config", "local settings");
  adopt("--workflow", "claude");
  const output = update(project, release((dir) => {
    append(dir, "speckit/claude/specify/templates/spec-template.md", "\nNew section.\n");
    append(dir, "speckit/claude/skills/speckit-plan/SKILL.md", "\nNew section.\n");
  }), []);
  assert.doesNotMatch(output, /^(CREATE|UPDATE|KEEP) .*spec/m);
  assert.deepEqual(tree(join(project, ".specify")), ["config"]);
  assert.ok(!tree(join(project, ".claude/skills")).some((path) => path.startsWith("speckit")));
});

test("an --integration project updates Spec Kit only", (t) => {
  const { project, adopt, release } = fixture(t);
  adopt("--integration", "codex");
  update(project, release((dir) => {
    append(dir, "workflow/plan/SKILL.md", "\nNew advice.\n");
    append(dir, "speckit/codex/specify/templates/spec-template.md", "\nNew section.\n");
  }), ["UPDATE .specify/templates/spec-template.md"]);
  assertManifest(project, { version: "99.0.0", agent: "codex", mode: "integration" });
});

test("only chosen tools get a NEXT line and no pin comparison", (t) => {
  const { project, adopt, release } = fixture(t);
  adopt("--workflow", "claude", "--design", "impeccable");
  const next = release((dir) => {
    const text = JSON.stringify(catalog).replaceAll(catalog.design.impeccable.version, "77.0.0");
    writeFileSync(join(dir, "tools/catalog.json"), text);
  });
  const output = update(project, next, []);
  const command = catalog.design.impeccable.install.claude.replaceAll(catalog.design.impeccable.version, "77.0.0");
  assert.deepEqual(output.split("\n").filter((line) => line.startsWith("NEXT ")), ["NEXT impeccable 77.0.0: " + command]);
  assert.deepEqual(manifest(project).tools, { design: "impeccable" });
});

test("the same release has nothing to update", (t) => {
  const { project, adopt } = fixture(t);
  adopt("--workflow", "claude", "--guardrails");
  const before = snapshot(project);
  for (const args of [["--update", "--dry-run"], ["--update"]]) {
    const output = adopt(...args);
    assert.match(output, upToDate);
    assert.deepEqual(changes(output), []);
    assert.deepEqual(snapshot(project), before);
  }
});

test("update needs a manifest and accepts only --dry-run", (t) => {
  const { adopt, refuse } = fixture(t);
  const others = [["--workflow", "claude"], ["--integration", "claude"], ["--guardrails"], ["--style", "caveman"],
    ...Object.entries(catalog).map(([category, tools]) => ["--" + category, Object.keys(tools)[0]])];
  assert.match(refuse("--update"), /--workflow/);
  for (const other of others) refuse("--update", ...other);
  adopt();
  for (const extra of [[], ["--dry-run"]]) assert.match(refuse("--update", ...extra), /--workflow/);
  adopt("--workflow", "claude");
  for (const other of others) refuse("--update", ...other);
});

test("update refuses to write through a symlink that replaced an installed folder or file", (t) => {
  for (const path of [".claude/skills/plan", ".claude/skills/plan/SKILL.md", ".claude"]) {
    const { root, project, adopt, release } = fixture(t);
    adopt("--workflow", "claude");
    const moved = join(root, "moved");
    renameSync(join(project, path), moved);
    symlinkSync(moved, join(project, path));
    const before = statSync(moved).isDirectory() ? snapshot(moved) : sha256(root, "moved");
    release((dir) => append(dir, "workflow/plan/SKILL.md", "\nNew advice.\n")).refuse("--update");
    assert.deepEqual(statSync(moved).isDirectory() ? snapshot(moved) : sha256(root, "moved"), before);
  }
});

test("a failure midway restores every file, folder and mode", { skip: isRoot }, (t) => {
  const { project, adopt, release } = fixture(t);
  const base = ".claude/skills/";
  adopt("--workflow", "claude");
  const next = release((dir) => {
    for (const name of ["build", "plan", "start"]) append(dir, `workflow/${name}/SKILL.md`, "\nNew advice.\n");
    append(dir, "speckit/claude/specify/templates/spec-template.md", "\nNew section.\n");
    append(dir, "template/AGENTS.md", "\nNew guidance.\n");
    rmSync(join(dir, "workflow/research"), { recursive: true });
    write(dir, "workflow/architecture/new.md", "new\n");
    write(dir, "workflow/extra/SKILL.md", skill("extra"));
  });
  chmodSync(join(project, base + "plan/SKILL.md"), 0o600);
  chmodSync(join(project, base + "research/SKILL.md"), 0o640);
  chmodSync(join(project, base + "research"), 0o700);
  // Each pair fails at another point, whatever the order: one per operation, then the manifest.
  for (const [folder, file] of [
    [base + "build", "SKILL.md"], [base + "start", "SKILL.md"], [base + "research", "SKILL.md"], [base + "architecture", "SKILL.md"],
    [".specify/templates", "spec-template.md"], [".agentic", "workplace.json"],
  ]) {
    const locked = [join(project, folder), join(project, folder, file)];
    const modes = locked.map((path) => statSync(path).mode);
    chmodSync(locked[1], 0o444);
    chmodSync(locked[0], 0o555);
    try {
      next.refuse("--update");
    } finally {
      locked.forEach((path, index) => chmodSync(path, modes[index]));
    }
  }
  assert.ok(!existsSync(join(project, base + "extra")));
  next.adopt("--update");
  assertManifest(project, { version: "99.0.0", agent: "claude" });
});
