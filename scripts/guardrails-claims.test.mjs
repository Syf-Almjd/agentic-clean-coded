import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { each, edits, fixture, patch, snapshot } from "./guardrails-helpers.mjs";

// Two linked worktrees on two branches, as two agents working in parallel would have.
function worktrees(t) {
  const f = fixture(t, { branch: "feat/a" });
  const other = join(f.root, "other tree");
  f.git("worktree", "add", "-q", "-b", "feat/b", other);
  const store = join(f.project, ".git/agentic-claims");
  const edit = (cwd, path) => f.guard(edits["claude Write"](path, "x\n"), { cwd });
  const ok = async (args, cwd) => {
    const r = await f.claim(args, cwd);
    assert.equal(r.status, 0, `claim.mjs ${args.join(" ")}: ${r.output}`);
    return r.output;
  };
  const refused = async (args, cwd) => {
    const r = await f.claim(args, cwd);
    assert.notEqual(r.status, 0, `claim.mjs ${args.join(" ")} should be refused`);
    assert.ok(r.stderr.trim(), "no reason on stderr");
    assert.doesNotMatch(r.stderr, /^\s+at .+:\d+:\d+\)?$/m, "stack trace");
    return r.output;
  };
  return { ...f, other, store, edit, ok, refused };
}

test("a claim is shared by every worktree, records its branch and worktree, and stays out of Git", async (t) => {
  const { project, other, store, ok, git } = worktrees(t);
  const before = [snapshot(project), snapshot(other)];
  await ok(["claim", "login", "src/login", "docs/login guide.md"]);
  for (const cwd of [project, other]) {
    const list = await ok(["list"], cwd);
    for (const part of ["login", "feat/a", "src/login", "docs/login guide.md"]) assert.ok(list.includes(part), `${part} not in: ${list}`);
  }
  const files = readdirSync(store);
  assert.equal(files.length, 1);
  assert.match(files[0], /\.json$/);
  const record = readFileSync(join(store, files[0]), "utf8");
  assert.ok(JSON.parse(record) && record.includes(project), "the claim does not record its worktree path");
  assert.equal(git("status", "--porcelain"), "");
  assert.deepEqual([snapshot(project), snapshot(other)], before);
});

test("edits to a path claimed by another branch are blocked, from every edit tool", async (t) => {
  const { project, other, guard, edit, ok } = worktrees(t);
  await ok(["claim", "login", "src/login", "package.json"]);
  await each(Object.entries(edits), async ([tool, shape]) => {
    const r = await guard(shape("src/login/form.js", "x\n"), { cwd: other });
    assert.equal(r.status, 2, `${tool}: exit ${r.status} ${r.stderr}`);
    assert.match(r.stderr, /login/, tool);
    const own = await guard(shape("src/login/form.js", "x\n"), { cwd: project });
    assert.equal(own.status, 0, `${tool} on the claiming branch: ${own.stderr}`);
  });
  for (const path of ["src/login", "src/login/deep/new.js", "package.json", "./src/login/a.js", "src/app/../login/a.js", join(other, "src/login/a.js")]) {
    assert.equal((await edit(other, path)).status, 2, `should block ${path}`);
  }
  for (const path of ["src/login-v2/a.js", "src/app.js", "src/log", "package.json.bak", "other/src/login/a.js", join(other, "src/app.js")]) {
    const r = await edit(other, path);
    assert.equal(r.status, 0, `should allow ${path}: ${r.stderr}`);
  }
});

test("a patch is blocked when any of its files is claimed", async (t) => {
  const { other, guard, ok } = worktrees(t);
  await ok(["claim", "login", "src/login"]);
  const patches = [
    patch("*** Update File: README.md", "@@", "-a", "+b", "*** Update File: src/login/a.js", "@@", "-a", "+b"),
    patch("*** Delete File: src/login/a.js"),
    patch("*** Update File: src/app.js", "*** Move to: src/login/app.js", "@@", "-a", "+b"),
  ];
  await each(patches, async (command) => {
    const r = await guard({ tool_name: "apply_patch", tool_input: { command } }, { cwd: other });
    assert.equal(r.status, 2, `should block:\n${command}`);
  });
});

test("overlapping claims from another branch are refused in both directions", async (t) => {
  const { other, store, ok, refused } = worktrees(t);
  await ok(["claim", "login", "src/login"]);
  await ok(["claim", "config", "config/app.json"]);
  const before = readdirSync(store).sort();
  await each([
    ["claim", "b1", "src/login"], ["claim", "b2", "src/login/form.js"], ["claim", "b3", "src"], ["claim", "b4", "src/login/"],
    ["claim", "b5", "./src/login"], ["claim", "b6", "config"], ["claim", "b7", "config/app.json"], ["claim", "b8", "free", "src/login/x.js"],
    ["claim", "b9", "."],
  ], async (args) => {
    assert.match(await refused(args, other), /feat\/a|login|config/, "the reason does not name the other claim");
  });
  assert.deepEqual(readdirSync(store).sort(), before, "a refused claim was stored");
  await ok(["claim", "sibling", "src/login-v2"], other);
  await ok(["claim", "login-form", "src/login/form.js"]); // the same branch may narrow its own claim
});

test("reusing a task name on another branch never replaces the first claim", async (t) => {
  const { other, store, claim, ok, edit } = worktrees(t);
  await ok(["claim", "login", "src/login"]);
  // Refusing it or storing it beside the first are both fine.
  await claim(["claim", "login", "docs"], other);
  const records = readdirSync(store).map((name) => readFileSync(join(store, name), "utf8")).join("");
  assert.ok(records.includes("feat/a") && records.includes("src/login"), `the first claim is gone: ${records}`);
  assert.equal((await edit(other, "src/login/a.js")).status, 2, "the first claim no longer protects its path");
});

test("release frees the path for other branches", async (t) => {
  const { other, store, edit, ok, refused } = worktrees(t);
  await ok(["claim", "login", "src/login"]);
  await ok(["claim", "docs", "docs"]);
  await ok(["release", "login"]);
  assert.equal(readdirSync(store).length, 1);
  const list = await ok(["list"], other);
  assert.ok(!list.includes("src/login") && list.includes("docs"), list);
  assert.equal((await edit(other, "src/login/a.js")).status, 0);
  assert.equal((await edit(other, "docs/a.txt")).status, 2);
  await ok(["claim", "login-b", "src/login"], other);
  await refused(["claim", "login", "src/login"]);
});

test("list works with no claims", async (t) => {
  const { ok, project } = worktrees(t);
  const before = snapshot(project);
  await ok(["list"]);
  assert.deepEqual(snapshot(project), before);
});

test("missing arguments and unknown commands are usage errors that store nothing", async (t) => {
  const { store, refused } = worktrees(t);
  for (const args of [[], ["claim"], ["claim", "login"], ["release"], ["nonsense", "x"]]) await refused(args);
  assert.ok(!existsSync(store) || readdirSync(store).length === 0);
});

test("a task name cannot write outside the claims folder", async (t) => {
  const { project, store, claim, git } = worktrees(t);
  const before = snapshot(project);
  const outside = () => readdirSync(join(project, ".git")).filter((name) => name !== "agentic-claims").sort();
  const gitBefore = outside();
  for (const task of ["../evil", "../../evil", "a/../../../evil", "/tmp/agentic-evil-claim"]) await claim(["claim", task, "src/x"]);
  assert.deepEqual(outside(), gitBefore);
  assert.deepEqual(snapshot(project), before);
  assert.ok(!existsSync("/tmp/agentic-evil-claim.json"));
  if (existsSync(store)) for (const name of readdirSync(store)) assert.match(name, /^[^/]+\.json$/);
  git("fsck", "--no-dangling");
});

test("claims outside a Git repository give a clear error", async (t) => {
  const { project, claim } = fixture(t, { git: false });
  const before = snapshot(project);
  for (const args of [["claim", "login", "src"], ["list"], ["release", "login"]]) {
    const r = await claim(args);
    assert.notEqual(r.status, 0, args.join(" "));
    assert.match(r.stderr, /git/i);
    assert.doesNotMatch(r.stderr, /^\s+at .+:\d+:\d+\)?$/m, "stack trace");
  }
  assert.deepEqual(snapshot(project), before);
});

test("a damaged claim file warns and leaves other claims working", async (t) => {
  const { other, store, edit, ok } = worktrees(t);
  await ok(["claim", "login", "src/login"]);
  writeFileSync(join(store, "a-broken.json"), "{ not json");
  const free = await edit(other, "src/app.js");
  assert.equal(free.status, 0, free.stderr);
  assert.ok(free.stderr.trim(), "no warning about the damaged claim");
  assert.equal((await edit(other, "src/login/a.js")).status, 2);
});
