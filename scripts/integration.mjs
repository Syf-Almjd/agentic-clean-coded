// Requires the official GitHub Spec Kit CLI on PATH. Run with make integration.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const installer = fileURLToPath(new URL("./adopt.sh", import.meta.url));
const integrations = { codex: ".agents", claude: ".claude", copilot: ".github" };

for (const [agent, directory] of Object.entries(integrations)) {
  test(`Spec Kit creates a feature with ${agent}`, (t) => {
    const cwd = realpathSync(mkdtempSync(join(tmpdir(), "spec kit-")));
    t.after(() => rmSync(cwd, { recursive: true, force: true }));
    const options = { cwd, encoding: "utf8", timeout: 100000 };
    execFileSync("bash", [installer, cwd, "--integration", agent], options);
    assert.ok(statSync(join(cwd, ".specify/templates/spec-template.md")).isFile());
    assert.ok(statSync(join(cwd, directory, "skills/speckit-specify/SKILL.md")).isFile());
    assert.equal(existsSync(join(cwd, ".git")), false);

    const output = execFileSync("./.specify/scripts/bash/create-new-feature.sh", [
      "--json", "--short-name", "verify", "Verify a change in an existing project",
    ], options);
    const spec = join(cwd, "specs/001-verify/spec.md");
    assert.equal(JSON.parse(output).SPEC_FILE, spec);
    assert.ok(readFileSync(spec, "utf8").trim().length > 0);
  });
}
