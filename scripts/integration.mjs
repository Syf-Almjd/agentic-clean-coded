// Requires the official GitHub Spec Kit CLI on PATH. Run with make integration.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const installer = fileURLToPath(new URL("./adopt.sh", import.meta.url));
const integrations = { codex: ".agents", claude: ".claude", copilot: ".github" };

// Maps each Spec Kit file to its contents and executable bits.
// Install times and the order of manifest entries are normalized. The CLI lists files in directory order,
// which differs between macOS and Linux.
function specKit(project, directory) {
  const files = new Map();
  const skills = readdirSync(join(project, directory, "skills")).filter((name) => name.startsWith("speckit-"));
  assert.ok(skills.length > 0, "no speckit skills in " + directory);
  for (const base of [".specify", ...skills.map((name) => join(directory, "skills", name))]) {
    for (const name of readdirSync(join(project, base), { recursive: true })) {
      const path = join(base, name);
      const info = statSync(join(project, path));
      if (!info.isFile()) continue;
      // latin1 keeps every byte distinct.
      let contents = readFileSync(join(project, path), "latin1");
      if (path.endsWith(".json")) {
        contents = contents.replace(/("(?:installed_at|updated_at)": )"[^"]*"/g, '$1"<time>"');
      }
      if (path.endsWith(".manifest.json")) {
        const manifest = JSON.parse(contents);
        manifest.files = Object.fromEntries(Object.entries(manifest.files).sort());
        contents = JSON.stringify(manifest);
      }
      files.set(path, { contents, executable: info.mode & 0o111 });
    }
  }
  return files;
}

for (const [agent, directory] of Object.entries(integrations)) {
  test(`bundled Spec Kit matches the official CLI and creates a feature with ${agent}`, (t) => {
    const root = realpathSync(mkdtempSync(join(tmpdir(), "spec kit-")));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const official = join(root, "official");
    const project = join(root, "project");
    for (const dir of [official, project]) mkdirSync(dir);
    const run = (cwd, command, args) => execFileSync(command, args, { cwd, encoding: "utf8", timeout: 100000 });

    run(official, "specify", ["init", "--here", "--integration", agent, "--non-interactive", "--ignore-agent-tools"]);
    run(project, "bash", [installer, project, "--integration", agent]);
    assert.equal(existsSync(join(project, ".git")), false);

    const expected = specKit(official, directory);
    const actual = specKit(project, directory);
    assert.ok(actual.delete(".specify/LICENSE"), "missing .specify/LICENSE");
    assert.deepEqual([...actual.keys()].sort(), [...expected.keys()].sort());
    for (const [path, file] of expected) {
      assert.ok(actual.get(path).contents === file.contents, path + " differs from the official output");
      assert.equal(actual.get(path).executable, file.executable, path + " has different executable bits");
    }

    const output = run(project, "./.specify/scripts/bash/create-new-feature.sh", [
      "--json", "--short-name", "verify", "Verify a change in an existing project",
    ]);
    const spec = join(project, "specs/001-verify/spec.md");
    assert.equal(JSON.parse(output).SPEC_FILE, spec);
    assert.ok(readFileSync(spec, "utf8").trim().length > 0);
  });
}
