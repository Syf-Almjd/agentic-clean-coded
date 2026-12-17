// Optional setup flags and the manifest they are recorded in.
import assert from "node:assert/strict";
import { chmodSync, cpSync, mkdirSync, readdirSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import {
  agents, assertManifest, catalog, fixture, hookConfigs, isRoot, listFiles, manifest, manifestPath, read, repository,
  sha256, snapshot, tree, userOwned, write,
} from "./test-helpers.mjs";

const choices = Object.entries(catalog).flatMap(([category, tools]) => Object.keys(tools).map((name) => [category, name]));
const guardrails = ".agentic/guardrails/";
const snippet = guardrails + "hooks-to-merge.json";
const lines = (output) => output.split("\n");

test("the catalog offers exactly the categories in the contract", () => {
  assert.deepEqual(Object.keys(catalog).sort(), ["compression", "design", "diagrams", "memory", "research", "workers"]);
});

for (const [agent, folder] of Object.entries(agents)) {
  test(agent + " records each catalog choice and prints its command without installing it", (t) => {
    const { project, adopt } = fixture(t);
    adopt("--workflow", agent);
    const before = snapshot(project).filter(([path]) => path !== manifestPath);
    const tools = {};
    for (const [category, name] of choices) {
      const tool = catalog[category][name];
      const output = adopt("--workflow", agent, "--" + category, name);
      const command = (tool.install[agent] ?? tool.install).replaceAll("{skills}", folder + "/skills");
      assert.ok(lines(output).includes(`NEXT ${name} ${tool.version}: ${command}`), output);
      assert.ok(lines(output).includes(`NOTE ${name}: ${tool.notes}`), output);
      assert.match(output, /^UPDATE \.agentic\/workplace\.json$/m);
      assert.doesNotMatch(output, /\{skills\}|^CREATE /m);
      // A new value replaces the one in its category. Other categories keep theirs.
      tools[category] = name;
      assertManifest(project, { agent, tools });
    }
    assert.deepEqual(snapshot(project).filter(([path]) => path !== manifestPath), before);
  });

  test(agent + " guardrails create the hook config and their own files", (t) => {
    const { project, adopt } = fixture(t);
    const args = ["--workflow", agent, "--guardrails"];
    assert.ok(lines(adopt(...args, "--dry-run")).includes("CREATE " + hookConfigs[agent]));
    assert.deepEqual(tree(project), []);
    const output = adopt(...args);
    assert.deepEqual(readdirSync(join(project, guardrails)).sort(), [...readdirSync(join(repository, "guardrails")).filter((name) => /(?<!\.test)\.mjs$/.test(name)), "config.json"].sort());
    assert.deepEqual(JSON.parse(read(project, guardrails + "config.json")), { test: null, testTimeoutSeconds: 300, allow: [] });
    assert.equal(read(project, hookConfigs[agent]), read(repository, `guardrails/hooks.${agent}.json`));
    for (const script of ["guard.mjs", "stop.mjs"]) assert.ok(read(project, hookConfigs[agent]).includes(guardrails + script));
    assert.equal(/\/hooks\b.*trust|trust.*\/hooks\b/i.test(output), agent === "codex", output);
    assert.doesNotMatch(output, /^MERGE /m);
    assertManifest(project, { agent, guardrails: true });

    // The user owns config.json: a rerun keeps it, and so does a rerun without the flag.
    write(project, guardrails + "config.json", '{"test":"make check"}');
    const installed = snapshot(project);
    for (const rerun of [args, ["--workflow", agent]]) {
      assert.doesNotMatch(adopt(...rerun), /^(CREATE|UPDATE) /m);
      assert.deepEqual(snapshot(project), installed);
    }
  });

  test(agent + " guardrails leave an existing hook config alone and write a snippet", (t) => {
    const { project, adopt } = fixture(t);
    write(project, hookConfigs[agent], '{"mine": true}\r\n');
    const output = adopt("--workflow", agent, "--guardrails");
    assert.ok(lines(output).includes(`MERGE ${snippet} into ${hookConfigs[agent]}`), output);
    assert.equal(read(project, hookConfigs[agent]), '{"mine": true}\r\n');
    assert.equal(read(project, snippet), read(repository, `guardrails/hooks.${agent}.json`));
    assertManifest(project, { agent, guardrails: true },
      listFiles(project).filter((path) => ![...userOwned, hookConfigs[agent]].includes(path)));
    const installed = snapshot(project);
    assert.doesNotMatch(adopt("--workflow", agent, "--guardrails"), /^(CREATE|UPDATE) /m);
    assert.deepEqual(snapshot(project), installed);
  });
}

test("an identical hook config needs no merge and an existing guardrails config survives", (t) => {
  const { project, adopt } = fixture(t);
  write(project, ".claude/settings.json", read(repository, "guardrails/hooks.claude.json"));
  write(project, guardrails + "config.json", '{"test":"npm test"}');
  assert.doesNotMatch(adopt("--workflow", "claude", "--guardrails"), /^MERGE /m);
  assert.deepEqual(readdirSync(join(project, guardrails)).filter((name) => name.startsWith("hooks")), []);
  assert.equal(read(project, guardrails + "config.json"), '{"test":"npm test"}');
  assertManifest(project, { agent: "claude", guardrails: true });
});

test("options can be combined, previewed and added later without losing earlier ones", (t) => {
  const together = fixture(t);
  const { project, adopt } = fixture(t);
  const base = ["--workflow", "claude"];
  const all = [...base, "--guardrails", "--style", "caveman", "--design", "taste", "--memory", "claude-mem"];
  adopt(...base, "--design", "impeccable");
  const before = snapshot(project);
  adopt(...all, "--dry-run");
  assert.deepEqual(snapshot(project), before);
  adopt(...base, "--guardrails");
  adopt(...base, "--style", "caveman");
  adopt(...base, "--design", "taste");
  assert.match(adopt(...base, "--memory", "claude-mem"), /^UPDATE \.agentic\/workplace\.json$/m);
  const expected = { agent: "claude", guardrails: true, style: "caveman", tools: { design: "taste", memory: "claude-mem" } };
  assertManifest(project, expected);
  // The route taken does not matter: one command gives the same project.
  together.adopt(...all);
  assert.deepEqual(snapshot(together.project), snapshot(project));
  for (const args of [base, all]) {
    assert.doesNotMatch(adopt(...args), /^(CREATE|UPDATE) /m);
    assertManifest(project, expected);
  }
});

test("the manifest lists only files the installer created or found identical", (t) => {
  const donor = fixture(t);
  donor.adopt("--workflow", "claude");
  const { project, adopt } = fixture(t);
  cpSync(join(donor.project, ".claude/skills/plan"), join(project, ".claude/skills/plan"), { recursive: true });
  for (const path of ["AGENTS.md", ".specify/config", ".claude/skills/mine/SKILL.md"]) write(project, path, "mine");
  adopt("--workflow", "claude");
  const { files } = manifest(project);
  const ours = listFiles(project).filter((path) => ![...userOwned, "AGENTS.md", ".specify/config", ".claude/skills/mine/SKILL.md"].includes(path));
  assert.ok(files[".claude/skills/plan/SKILL.md"]);
  assertManifest(project, { agent: "claude" }, ours);
});

test("--integration records its mode and a bare setup records nothing", (t) => {
  const { project, adopt } = fixture(t);
  adopt("--integration", "copilot");
  assertManifest(project, { agent: "copilot", mode: "integration" });
  const bare = fixture(t);
  bare.adopt();
  assert.deepEqual(listFiles(bare.project), [".agentic/context.md", "AGENTS.md"]);
});

test("options are refused without --workflow, with a bad value or when repeated", (t) => {
  const { refuse } = fixture(t);
  const first = Object.entries(catalog).map(([category, tools]) => ["--" + category, Object.keys(tools)[0]]);
  for (const option of [["--guardrails"], ["--style", "caveman"], ...first]) {
    refuse(...option);
    refuse("--integration", "claude", ...option);
  }
  for (const option of [["--style", "caveman"], ...first]) {
    refuse("--workflow", "claude", option[0]);
    refuse("--workflow", "claude", ...option, ...option);
  }
  refuse("--workflow", "claude", "--design", "impeccable", "--design", "taste");
  refuse("--workflow", "claude", "--workflow", "codex");
  refuse("--integration", "claude", "--integration", "claude");
  for (const bad of ["unknown", "", "constructor", "__proto__", "Impeccable"]) {
    for (const [category, tools] of Object.entries(catalog)) {
      const output = refuse("--workflow", "claude", "--" + category, bad);
      for (const name of Object.keys(tools)) assert.ok(output.includes(name), output);
    }
    assert.match(refuse("--workflow", "claude", "--style", bad), /caveman/);
    refuse("--workflow", bad);
  }
});

test("a project set up for one agent refuses another", (t) => {
  const { adopt, refuse } = fixture(t);
  adopt("--workflow", "claude");
  for (const args of [["--workflow", "codex"], ["--integration", "copilot"], ["--workflow", "codex", "--dry-run"]]) {
    assert.match(refuse(...args), /already set up for claude/);
  }
});

test("a malformed manifest stops setup and update before any write", async (t) => {
  const { project, adopt, refuse } = fixture(t);
  adopt("--workflow", "claude");
  const valid = manifest(project);
  const broken = [
    "", "not json", "null", "[]", "{}", '"text"',
    ...[{ agent: "unknown" }, { agent: undefined }, { mode: "other" }, { version: undefined }, { files: undefined }, { files: ["AGENTS.md"] },
      { files: { "AGENTS.md": "not a hash" } }, { files: { "AGENTS.md": null } }, { tools: [] }, { tools: null }, { guardrails: "yes" },
      { style: 1 }].map((change) => JSON.stringify({ ...valid, ...change })),
  ];
  for (const text of broken) {
    await t.test(text.slice(-110) || "empty file", () => {
      writeFileSync(join(project, manifestPath), text);
      for (const args of [["--workflow", "claude"], ["--workflow", "claude", "--guardrails"], ["--update"]]) {
        assert.match(refuse(...args), /workplace\.json/);
      }
    });
  }
});

test("manifest paths cannot reach outside the installer's folders", async (t) => {
  const { root, project, adopt, refuse } = fixture(t);
  adopt("--workflow", "claude");
  const valid = manifest(project);
  const outside = join(root, "outside.md");
  // Every victim is recorded with its true hash, so a trusting update would delete it.
  for (const path of ["README.md", "src/app.md", ".git/config", ".github/workflows/ci.yml", ".agents/skills/x/SKILL.md", ".claudeish/x"]) {
    write(project, path, "precious");
  }
  writeFileSync(outside, "precious");
  mkdirSync(join(root, "linked"));
  writeFileSync(join(root, "linked/SKILL.md"), "precious");
  symlinkSync(join(root, "linked"), join(project, ".claude/skills/linked"));
  symlinkSync(outside, join(project, ".claude/skills/link.md"));
  const hash = sha256(root, "outside.md");
  // Control: none of these files is a problem until the manifest names it.
  adopt("--workflow", "claude");
  adopt("--update");
  for (const path of [
    outside, "../outside.md", ".claude/../../outside.md", ".claude/../README.md", ".claude\\skills\\plan\\SKILL.md", "..\\outside.md",
    "README.md", "src/app.md", ".git/config", ".github/workflows/ci.yml", ".agents/skills/x/SKILL.md", ".claudeish/x",
    ".claude/skills/linked/SKILL.md", ".claude/skills/link.md", "", ".", ".claude",
  ]) {
    await t.test(path.replace(root, "<absolute>") || "empty path", () => {
      writeFileSync(join(project, manifestPath), JSON.stringify({ ...valid, files: { ...valid.files, [path]: hash } }));
      for (const args of [["--workflow", "claude"], ["--workflow", "claude", "--guardrails"], ["--update"], ["--update", "--dry-run"]]) refuse(...args);
      for (const file of ["outside.md", "linked/SKILL.md"]) assert.equal(read(root, file), "precious");
    });
  }
});

test("a symlinked manifest or hook folder is refused", (t) => {
  const { root, project, refuse } = fixture(t);
  mkdirSync(join(root, "elsewhere"));
  symlinkSync(join(root, "elsewhere"), join(project, ".codex"));
  refuse("--workflow", "codex", "--guardrails");
  assert.deepEqual(tree(join(root, "elsewhere")), []);
  const other = fixture(t);
  other.adopt("--workflow", "codex");
  cpSync(join(other.project, manifestPath), join(root, "workplace.json"));
  mkdirSync(join(project, dirname(manifestPath)));
  symlinkSync(join(root, "workplace.json"), join(project, manifestPath));
  for (const args of [["--workflow", "codex"], ["--update"]]) refuse(...args);
});

test("adding an option rolls back when the manifest cannot be written", { skip: isRoot }, (t) => {
  const { project, adopt, refuse } = fixture(t);
  adopt("--workflow", "claude");
  chmodSync(join(project, manifestPath), 0o444);
  chmodSync(join(project, ".agentic"), 0o555);
  try {
    refuse("--workflow", "claude", "--style", "caveman");
  } finally {
    chmodSync(join(project, ".agentic"), 0o755);
  }
  chmodSync(join(project, manifestPath), 0o644);
  adopt("--workflow", "claude", "--style", "caveman");
  assertManifest(project, { agent: "claude", style: "caveman" });
});

test("context.md credits the template once and --no-credit leaves the line out", (t) => {
  const credit = /Set up with \[agentic-clean-coded\]\(https:\/\/github\.com\/Syf-Almjd\/agentic-clean-coded\)/g;
  for (const args of [[], ["--workflow", "claude"], ["--integration", "codex"]]) {
    const withCredit = fixture(t);
    writeFileSync(join(withCredit.project, "README.md"), "# Mine\n");
    withCredit.adopt(...args);
    const context = read(withCredit.project, ".agentic/context.md");
    assert.equal(context.match(credit)?.length, 1);
    assert.equal(read(withCredit.project, "README.md"), "# Mine\n");

    const without = fixture(t);
    writeFileSync(join(without.project, "README.md"), "# Mine\n");
    without.adopt(...args, "--no-credit");
    assert.equal(read(without.project, ".agentic/context.md"), context.slice(0, context.indexOf("\nSet up with")));
    if (args.length) assert.deepEqual(manifest(without.project), manifest(withCredit.project));
  }
});

test("a deleted credit line stays deleted after setup and update", (t) => {
  const { project, adopt, release } = fixture(t);
  adopt("--workflow", "codex");
  writeFileSync(join(project, ".agentic/context.md"), "our notes\n");
  adopt("--workflow", "codex");
  release().adopt("--update");
  assert.equal(read(project, ".agentic/context.md"), "our notes\n");
});
