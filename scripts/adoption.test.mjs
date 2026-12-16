import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const installer = fileURLToPath(new URL("./adopt.sh", import.meta.url));
const read = (dir, path) => readFileSync(join(dir, path), "utf8");
const tree = (dir) => readdirSync(dir, { recursive: true }).sort();

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "adoption-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const project = join(root, "my project");
  mkdirSync(project);
  const cli = (body) => writeFileSync(join(root, "specify"), "#!/bin/sh\nset -eu\n" + body, { mode: 0o755 });
  cli("exit 72");
  function run(...args) {
    const result = spawnSync("bash", [installer, project, ...args], {
      cwd: root,
      env: { ...process.env, PATH: root + ":" + process.env.PATH },
      encoding: "utf8",
      timeout: 10000,
    });
    assert.ifError(result.error);
    return { status: result.status, output: result.stdout + result.stderr };
  }
  function adopt(...args) {
    const { status, output } = run(...args);
    assert.equal(status, 0, output);
    return output;
  }
  return { root, project, cli, run, adopt };
}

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
  assert.deepEqual(tree(project), [...Object.keys(files), ".agentic", ".agentic/context.md"].sort());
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

const commands = ["start", "research", "plan", "build", "review", "ship", "sleep-eval"];
const source = fileURLToPath(new URL("../workflow/", import.meta.url));

for (const [agent, folder] of Object.entries({ codex: ".agents", claude: ".claude", copilot: ".github" })) {
  test(agent + " previews and installs seven usable skills without Specify", (t) => {
    const { project, adopt } = fixture(t);
    const args = ["--workflow", agent];
    const skills = join(project, folder, "skills");
    const preview = adopt(...args, "--dry-run");
    assert.deepEqual(tree(project), []);
    for (const name of commands) assert.ok(preview.includes(folder + "/skills/" + name + "/SKILL.md"));

    adopt(...args);
    assert.deepEqual(readdirSync(skills).sort(), [...commands].sort());
    assert.ok(read(project, "AGENTS.md").includes(".agentic/context.md"));
    assert.ok(read(project, ".agentic/context.md").trim());
    assert.ok(!tree(project).includes(".specify"));
    for (const name of commands) {
      const skill = read(skills, name + "/SKILL.md");
      const metadata = skill.match(/^---\r?\n([\s\S]+?)\r?\n---\r?\n/)?.[1];
      assert.match(metadata, new RegExp("^name: " + name + "$", "m"));
      assert.match(metadata, /^description: \S/m);
    }
    for (const [command, reference] of [["start", "grill-me"], ["build", "tdd"], ["review", "code-review"]]) {
      const dir = command + "/references";
      for (const file of ["LICENSE", reference + ".md"]) {
        const path = join(dir, file);
        assert.equal(read(skills, path), read(source, path));
      }
    }
    assert.doesNotMatch(adopt(...args), /^CREATE /m);
  });
}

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

test("failed Spec Kit generation leaves the target unchanged", (t) => {
  const { project, run, cli } = fixture(t);
  cli("mkdir -p .specify; touch .specify/partial; exit 1");
  const result = run("--integration", "claude");
  assert.notEqual(result.status, 0);
  assert.deepEqual(tree(project), []);
});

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

test("Spec Kit runs in isolation and adds its generated files only once", (t) => {
  const { project, cli, adopt } = fixture(t);
  const skill = ".agents/skills/speckit-plan/SKILL.md";
  const spec = ".specify/templates/spec-template.md";
  const args = ["--integration", "codex"];
  writeFileSync(join(project, "AGENTS.md"), "existing guidance");
  cli(`
    test "$1" = init
    test ! -f AGENTS.md
    case " $* " in *" --integration codex "*) ;; *) exit 2 ;; esac
    mkdir -p .specify/templates .agents/skills/speckit-plan
    echo "new guidance" > AGENTS.md
    echo "plan" > ${skill}
    echo "spec" > ${spec}
  `);
  assert.match(adopt(...args, "--dry-run"), /spec-template\.md/);
  assert.deepEqual(tree(project), ["AGENTS.md"]);
  adopt(...args);
  assert.equal(read(project, "AGENTS.md"), "existing guidance");
  assert.equal(read(project, skill), "plan\n");
  assert.equal(read(project, spec), "spec\n");
  writeFileSync(join(project, spec), "customized");
  cli("exit 72");
  adopt(...args);
  assert.equal(read(project, spec), "customized");
});

test("existing Spec Kit installation is never mixed with another integration", (t) => {
  const { project, adopt } = fixture(t);
  mkdirSync(join(project, ".specify"));
  writeFileSync(join(project, ".specify/config"), "local settings");
  adopt("--integration", "copilot");
  assert.equal(read(project, ".specify/config"), "local settings");
  assert.deepEqual(tree(project), [".agentic", ".agentic/context.md", ".specify", ".specify/config", "AGENTS.md"]);
});

test("refuses to install onto its own template checkout", () => {
  const repository = fileURLToPath(new URL("../", import.meta.url));
  const result = spawnSync("bash", [installer, repository, "--dry-run"], { encoding: "utf8", timeout: 10000 });
  assert.ifError(result.error);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr + result.stdout, /template|itself|source/i);
});

test("conflicting agent skills block the entire installation", (t) => {
  const { project, run, cli } = fixture(t);
  const skill = ".claude/skills/speckit-plan";
  mkdirSync(join(project, skill), { recursive: true });
  writeFileSync(join(project, skill, "SKILL.md"), "my plan");
  const original = tree(project);
  cli(`
    mkdir -p .specify/templates ${skill}
    echo "new" > .specify/templates/spec-template.md
    echo "new" > ${skill}/SKILL.md
  `);
  const result = run("--integration", "claude");
  assert.notEqual(result.status, 0);
  assert.match(result.output, /conflict/i);
  assert.deepEqual(tree(project), original);
  assert.equal(read(project, skill + "/SKILL.md"), "my plan");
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
