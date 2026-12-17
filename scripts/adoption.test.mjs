import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  accessSync, chmodSync, constants, cpSync, existsSync, mkdirSync, readdirSync, symlinkSync, writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import {
  agents, fixture, installer, isRoot, read, repository, sha256, skillFolders, skillNames, snapshot, tree, write,
} from "./test-helpers.mjs";

test("preview leaves an empty directory untouched and installation adds only guidance", (t) => {
  const { project, adopt } = fixture(t);
  const preview = adopt("--dry-run");
  assert.match(preview, /AGENTS\.md/);
  assert.match(preview, /\.agentic\/context\.md/);
  assert.deepEqual(tree(project), []);
  adopt();
  assert.deepEqual(tree(project), [".agentic", ".agentic/context.md", "AGENTS.md"]);
  assert.doesNotMatch(read(project, ".agentic/context.md"), /{{PROJECT_HINTS}}/);
});

test("existing instructions, build files and local edits survive repeated adoption", (t) => {
  const { project, adopt } = fixture(t);
  const files = {
    "AGENTS.md": "My existing policy\r\n",
    "CLAUDE.md": "Team preferences",
    "Makefile": "test:\n\ttouch ran-command\n",
    ".env": "PRIVATE_VALUE=should-never-be-copied",
    "package.json": JSON.stringify({ scripts: { test: "touch ran-command" } }),
    "package-lock.json": "{}",
  };
  for (const [file, contents] of Object.entries(files)) writeFileSync(join(project, file), contents);
  const output = adopt();
  const context = read(project, ".agentic/context.md");
  assert.match(context, /npm (?:run )?test/);
  assert.doesNotMatch(context + output, /ran-command|should-never-be-copied|{{PROJECT_HINTS}}/);
  writeFileSync(join(project, ".agentic/context.md"), "edited locally");
  adopt();
  assert.equal(read(project, ".agentic/context.md"), "edited locally");
  assert.deepEqual(tree(project), [...Object.keys(files), ".agentic", ".agentic/agents-to-merge.md", ".agentic/context.md"].sort());
  for (const [file, contents] of Object.entries(files)) assert.equal(read(project, file), contents);
});

test("invalid options fail before any writes", (t) => {
  const { project, run } = fixture(t);
  for (const args of [
    ["--force"], ["--integration"], ["--integration", "unknown"],
    ["--workflow"], ["--workflow", "unknown"], ["--workflow", "codex", "--integration", "claude"],
  ]) {
    assert.notEqual(run(...args).status, 0);
    assert.deepEqual(tree(project), []);
  }
});

const speckit = ["analyze", "checklist", "clarify", "constitution", "converge", "implement", "plan", "specify", "tasks"]
  .map((name) => "speckit-" + name);
const source = join(repository, "workflow");

function assertSkills(skills, names) {
  assert.deepEqual(readdirSync(skills).sort(), [...names].sort());
  for (const name of names) {
    const metadata = read(skills, name + "/SKILL.md").match(/^---\r?\n([\s\S]+?)\r?\n---\r?\n/)?.[1];
    assert.match(metadata, new RegExp("^name: ([\"']?)" + name + "\\1$", "m"));
    assert.match(metadata, /^description: \S/m);
  }
}

function assertSpecKit(project, agent) {
  assert.match(read(project, ".specify/LICENSE"), /MIT License[\s\S]*GitHub/);
  for (const name of ["spec", "plan", "tasks", "checklist", "constitution"]) {
    assert.ok(read(project, ".specify/templates/" + name + "-template.md").trim());
  }
  const bash = join(project, ".specify/scripts/bash");
  for (const name of readdirSync(bash)) if (name.endsWith(".sh")) accessSync(join(bash, name), constants.X_OK);
  const manifests = readdirSync(join(project, ".specify/integrations")).filter((name) => name.endsWith(".manifest.json"));
  assert.deepEqual(manifests.sort(), [agent + ".manifest.json", "speckit.manifest.json"].sort());
  const listed = manifests.flatMap((name) => Object.entries(JSON.parse(read(project, ".specify/integrations/" + name)).files));
  for (const name of speckit) assert.ok(listed.some(([path]) => path === agents[agent] + "/skills/" + name + "/SKILL.md"));
  for (const [path, expected] of listed) {
    assert.equal(sha256(project, path), expected, path + " differs from its upstream manifest");
  }
}

for (const [agent, folder] of Object.entries(agents)) {
  test(agent + " previews and installs the workflow with Spec Kit and no Specify CLI", (t) => {
    const { project, adopt } = fixture(t);
    const args = ["--workflow", agent];
    const skills = join(project, folder, "skills");
    const preview = adopt(...args, "--dry-run");
    assert.deepEqual(tree(project), []);
    for (const name of [...skillNames(agent), ...speckit]) assert.ok(preview.includes(folder + "/skills/" + name + "/SKILL.md"));
    assert.ok(preview.includes(".specify/templates/spec-template.md"));

    adopt(...args);
    assertSkills(skills, [...skillNames(agent), ...speckit]);
    assertSpecKit(project, agent);
    assert.ok(read(project, "AGENTS.md").includes(".agentic/context.md"));
    assert.ok(read(project, ".agentic/context.md").trim());
    for (const [command, reference] of [["start", "grill-me"], ["build", "tdd"], ["review", "code-review"]]) {
      for (const file of ["LICENSE", reference + ".md"]) {
        const path = join(command, "references", file);
        assert.equal(read(skills, path), read(source, path));
      }
    }
    for (const name of skillFolders) {
      const installedAs = agent === "claude" && name === "ship" ? "deliver" : name;
      const expected = read(source, name + "/SKILL.md");
      assert.equal(read(skills, installedAs + "/SKILL.md"), installedAs === name ? expected : expected.replace("name: ship", "name: deliver"));
    }
    const installed = snapshot(project);
    assert.doesNotMatch(adopt(...args), /^CREATE /m);
    assert.deepEqual(snapshot(project), installed);
  });

  test(agent + " installs Spec Kit alone and its script creates a feature", (t) => {
    const { project, adopt } = fixture(t);
    const [args, template] = [["--integration", agent], ".specify/templates/spec-template.md"];
    writeFileSync(join(project, "AGENTS.md"), "existing guidance");
    assert.ok(adopt(...args, "--dry-run").includes(template));
    assert.deepEqual(tree(project), ["AGENTS.md"]);
    adopt(...args);
    assert.deepEqual(readdirSync(project).sort(), [".agentic", folder, ".specify", "AGENTS.md"].sort());
    assert.equal(read(project, "AGENTS.md"), "existing guidance");
    assertSkills(join(project, folder, "skills"), speckit);
    assertSpecKit(project, agent);

    const feature = spawnSync("./.specify/scripts/bash/create-new-feature.sh", [
      "--json", "--short-name", "verify", "Verify a change in an existing project",
    ], { cwd: project, encoding: "utf8", timeout: 10000 });
    assert.ifError(feature.error);
    assert.equal(feature.status, 0, feature.stderr);
    assert.equal(JSON.parse(feature.stdout).SPEC_FILE, join(project, "specs/001-verify/spec.md"));
    assert.ok(read(project, "specs/001-verify/spec.md").trim());

    writeFileSync(join(project, template), "customized");
    assert.doesNotMatch(adopt(...args), /^CREATE /m);
    assert.equal(read(project, template), "customized");
  });
}

test("every skill the contract names ships in workflow/", () => {
  assert.deepEqual(skillFolders, [
    "architecture", "build", "check", "debug", "design-rules", "doctor", "handoff", "lesson", "plan", "prototype",
    "research", "review", "ship", "sleep-eval", "start", "team", "tour", "triage", "update-brain",
  ]);
});

test("installed skills are the workflow folders that hold a SKILL.md", (t) => {
  const { project, release } = fixture(t);
  const { adopt } = release((dir) => {
    write(dir, "workflow/extra/SKILL.md", "---\nname: extra\ndescription: Added later.\n---\nBody\n");
    write(dir, "workflow/drafts/notes.md", "not a skill");
  });
  adopt("--workflow", "codex");
  assertSkills(join(project, ".agents/skills"), [...skillNames("codex"), "extra", ...speckit]);
});

test("caveman is installed only with --style", (t) => {
  const { project, adopt } = fixture(t);
  adopt("--workflow", "claude");
  assert.ok(!existsSync(join(project, ".claude/skills/caveman")));
  adopt("--workflow", "claude", "--style", "caveman");
  assertSkills(join(project, ".claude/skills"), [...skillNames("claude"), "caveman", ...speckit]);
  assert.equal(read(project, ".claude/skills/caveman/SKILL.md"), read(source, "caveman/SKILL.md"));
});

test("a customized workflow skill blocks all writes even on a fresh install", (t) => {
  const { project, run } = fixture(t);
  const path = ".claude/skills/sleep-eval";
  mkdirSync(join(project, path), { recursive: true });
  writeFileSync(join(project, path, "SKILL.md"), "my nightly checks");
  const before = tree(project);
  for (const flags of [["--dry-run"], []]) {
    const result = run("--workflow", "claude", ...flags);
    assert.notEqual(result.status, 0);
    assert.match(result.output, /sleep-eval/);
    assert.deepEqual(tree(project), before);
    assert.equal(read(project, path + "/SKILL.md"), "my nightly checks");
  }
});

test("workflow refuses a symlinked skill directory before writing any files", (t) => {
  const { project, root, run } = fixture(t);
  const outside = join(root, "outside");
  mkdirSync(outside);
  mkdirSync(join(project, ".github/skills"), { recursive: true });
  symlinkSync(outside, join(project, ".github/skills/review"));
  const before = tree(project);
  assert.notEqual(run("--workflow", "copilot").status, 0);
  assert.deepEqual(tree(project), before);
  assert.deepEqual(tree(outside), []);
});

for (const flag of ["--workflow", "--integration"]) {
  test(flag + " rolls back when a write fails midway", { skip: isRoot }, (t) => {
    for (const locked of [".agentic", ".claude", "."]) {
      const { project, run } = fixture(t);
      mkdirSync(join(project, locked), { recursive: true });
      chmodSync(join(project, locked), 0o555);
      const before = snapshot(project);
      assert.notEqual(run(flag, "claude").status, 0);
      assert.deepEqual(snapshot(project), before);
      chmodSync(project, 0o755);
    }
  });

  test(flag + " keeps an existing Spec Kit installation byte for byte", (t) => {
    const { project, adopt } = fixture(t);
    const custom = ".github/skills/speckit-plan";
    mkdirSync(join(project, ".specify"));
    mkdirSync(join(project, custom), { recursive: true });
    writeFileSync(join(project, ".specify/config"), "local settings\r\n");
    writeFileSync(join(project, custom, "SKILL.md"), "my plan");
    const before = snapshot(join(project, ".specify"));
    assert.match(adopt(flag, "copilot"), /^SKIP \.specify/m);
    assert.deepEqual(snapshot(join(project, ".specify")), before);
    assert.equal(read(project, custom + "/SKILL.md"), "my plan");
    const added = flag === "--workflow" ? skillNames("copilot") : [];
    assert.deepEqual(readdirSync(join(project, ".github/skills")).sort(), [...added, "speckit-plan"].sort());
    for (const file of ["AGENTS.md", ".agentic/context.md"]) assert.ok(read(project, file).trim());
  });

  test(flag + " is blocked by a conflicting Spec Kit skill before any write", (t) => {
    const { project, run } = fixture(t);
    const path = ".claude/skills/speckit-tasks/SKILL.md";
    mkdirSync(dirname(join(project, path)), { recursive: true });
    writeFileSync(join(project, path), "my tasks");
    const before = snapshot(project);
    for (const extra of [["--dry-run"], []]) {
      const result = run(flag, "claude", ...extra);
      assert.notEqual(result.status, 0);
      assert.ok(result.output.includes("Spec Kit conflict: " + path), result.output);
      assert.deepEqual(snapshot(project), before);
    }
  });

  test(flag + " accepts an identical Spec Kit skill", (t) => {
    const other = fixture(t);
    const { project, adopt } = fixture(t);
    const skill = ".claude/skills/speckit-plan";
    other.adopt("--integration", "claude");
    cpSync(join(other.project, skill), join(project, skill), { recursive: true });
    const output = adopt(flag, "claude");
    assert.ok(!output.includes("CREATE " + skill));
    assertSkills(join(project, ".claude/skills"), flag === "--workflow" ? [...skillNames("claude"), ...speckit] : speckit);
    assertSpecKit(project, "claude");
  });

  test(flag + " refuses a symlinked .specify", (t) => {
    const { project, root, run } = fixture(t);
    const outside = join(root, "outside");
    mkdirSync(outside);
    symlinkSync(outside, join(project, ".specify"));
    assert.notEqual(run(flag, "codex").status, 0);
    assert.deepEqual(tree(project), [".specify"]);
    assert.deepEqual(tree(outside), []);
  });
}

for (const path of [".agentic", "AGENTS.md"]) {
  test("rejects symlinked destination before making changes: " + path, (t) => {
    const { project, root, run } = fixture(t);
    const outside = join(root, "outside");
    mkdirSync(outside);
    symlinkSync(path === ".agentic" ? outside : join(outside, "missing"), join(project, path));
    assert.notEqual(run().status, 0);
    assert.deepEqual(tree(outside), []);
    assert.deepEqual(readdirSync(project), [path]);
  });
}

test("refuses to install onto its own template checkout", () => {
  const result = spawnSync("bash", [installer, repository, "--dry-run"], { encoding: "utf8", timeout: 10000 });
  assert.ifError(result.error);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr + result.stdout, /template|itself|source/i);
});

test("context uses project markers and ignores symlinked manifests", (t) => {
  const { root, project, adopt } = fixture(t);
  writeFileSync(join(project, "go.mod"), "module local");
  writeFileSync(join(root, "package.json"), JSON.stringify({ scripts: { test: "exit 1" } }));
  symlinkSync(join(root, "package.json"), join(project, "package.json"));
  adopt();
  const context = read(project, ".agentic/context.md");
  assert.match(context, /go test \.\/\.\.\./);
  assert.doesNotMatch(context, /npm test/);
});
