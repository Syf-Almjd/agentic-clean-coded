// Shared fixture for the installer tests. Everything runs through the public scripts/adopt.sh.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  appendFileSync, cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync,
  realpathSync, rmSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const repository = fileURLToPath(new URL("../", import.meta.url));
export const installer = join(repository, "scripts/adopt.sh");
export const agents = { codex: ".agents", claude: ".claude", copilot: ".github" };
export const hookConfigs = { codex: ".codex/hooks.json", claude: ".claude/settings.json", copilot: ".github/hooks/agentic.json" };
export const manifestPath = ".agentic/workplace.json";
export const userOwned = [manifestPath, ".agentic/context.md", ".agentic/guardrails/config.json"];
export const isRoot = process.getuid?.() === 0 && "root ignores modes";

export const read = (dir, path) => readFileSync(join(dir, path), "utf8");
export const tree = (dir) => readdirSync(dir, { recursive: true }).sort();
export const listFiles = (dir) => tree(dir).filter((path) => lstatSync(join(dir, path)).isFile());
export const sha256 = (dir, path) => createHash("sha256").update(readFileSync(join(dir, path))).digest("hex");
export const manifest = (project) => JSON.parse(read(project, manifestPath));
export const catalog = JSON.parse(read(repository, "tools/catalog.json"));

export function write(dir, path, contents) {
  mkdirSync(dirname(join(dir, path)), { recursive: true });
  writeFileSync(join(dir, path), contents);
}

export const append = (dir, path, text) => appendFileSync(join(dir, path), text);

// Every path with its mode and contents, so a failed run cannot hide an altered file.
export const snapshot = (dir) => tree(dir).map((path) => {
  const info = lstatSync(join(dir, path));
  const contents = info.isSymbolicLink() ? readlinkSync(join(dir, path)) : info.isFile() ? readFileSync(join(dir, path), "latin1") : null;
  return [path, info.mode, contents];
});

// Workflow skills come from the folders in workflow/. Claude Code reserves the name "ship".
export const skillFolders = readdirSync(join(repository, "workflow"))
  .filter((name) => name !== "caveman" && existsSync(join(repository, "workflow", name, "SKILL.md"))).sort();
export const skillNames = (agent) => skillFolders.map((name) => agent === "claude" && name === "ship" ? "deliver" : name);

// The manifest must describe exactly the expected paths, with the hash of what is on disk.
export function assertManifest(project, expected, paths = listFiles(project).filter((path) => !userOwned.includes(path))) {
  const text = read(project, manifestPath);
  const actual = JSON.parse(text);
  assert.equal(text, JSON.stringify(actual, null, 2) + "\n");
  assert.deepEqual(Object.keys(actual.files), [...paths].sort());
  assert.deepEqual(actual, {
    source: "https://github.com/Syf-Almjd/agentic-clean-coded",
    version: read(repository, "VERSION").trim(),
    mode: "workflow", guardrails: false, style: null, tools: {},
    files: Object.fromEntries(paths.map((path) => [path, sha256(project, path)])),
    ...expected,
  });
}

// Loaded into the installer process. PATH stubs miss absolute paths and fetch, this does not.
const deny = `
const deny = (what) => () => {
  require("node:fs").appendFileSync(process.env.ADOPT_FORBIDDEN, what + "\\n");
  throw new Error("forbidden: " + what);
};
const child = require("node:child_process");
for (const name of ["spawn", "spawnSync", "exec", "execSync", "execFile", "execFileSync", "fork"]) child[name] = deny(name);
require("node:net").Socket.prototype.connect = deny("network");
require("node:module").syncBuiltinESMExports();
`;

export function fixture(t) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "adoption-")));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const project = join(root, "my project");
  mkdirSync(project);
  // The installer must not run or download anything. Every attempt fails and leaves a record.
  const forbidden = join(root, "forbidden.log");
  const bin = join(root, "bin");
  mkdirSync(bin);
  for (const name of ["specify", "npx", "npm", "uv", "pip", "git", "curl", "wget"]) {
    writeFileSync(join(bin, name), `#!/bin/sh\necho ${name} >> "${forbidden}"\nexit 72\n`, { mode: 0o755 });
  }
  writeFileSync(join(root, "deny.cjs"), deny);

  function runner(script) {
    function run(...args) {
      const result = spawnSync("bash", [script, project, ...args], {
        cwd: root,
        env: {
          ...process.env, PATH: bin + ":" + process.env.PATH,
          NODE_OPTIONS: "--require " + join(root, "deny.cjs"), ADOPT_FORBIDDEN: forbidden,
        },
        encoding: "utf8",
        timeout: 20000,
      });
      assert.ifError(result.error);
      assert.equal(existsSync(forbidden) ? readFileSync(forbidden, "utf8") : "", "", "the installer ran a command or used the network");
      return { status: result.status, output: result.stdout + result.stderr };
    }
    // Every refusal must leave the project byte for byte as it was.
    function refuse(...args) {
      const before = snapshot(project);
      const { status, output } = run(...args);
      assert.notEqual(status, 0, "expected a refusal: " + args.join(" ") + "\n" + output);
      assert.deepEqual(snapshot(project), before);
      return output;
    }
    function adopt(...args) {
      const { status, output } = run(...args);
      assert.equal(status, 0, output);
      return output;
    }
    return { run, refuse, adopt };
  }

  // A later release: a copy of this repository with a new version and the given edits.
  let releases = 0;
  function release(edit = () => {}, version = "99.0.0") {
    const dir = join(root, "release " + ++releases);
    mkdirSync(dir);
    for (const name of readdirSync(repository)) {
      if ([".git", ".claude", "work", "evals", "node_modules"].includes(name)) continue;
      cpSync(join(repository, name), join(dir, name), { recursive: true });
    }
    writeFileSync(join(dir, "VERSION"), version + "\n");
    edit(dir);
    return { dir, ...runner(join(dir, "scripts/adopt.sh")) };
  }
  return { root, project, release, ...runner(installer) };
}
