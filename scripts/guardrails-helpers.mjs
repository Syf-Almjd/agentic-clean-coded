// Shared by scripts/guardrails*.test.mjs and scripts/doctor.test.mjs. Runs the guardrails the way an agent does:
// installed copies, real child processes, JSON on stdin, a temporary Git repo and a private HOME.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cpSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, realpathSync, rmSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const guardrails = fileURLToPath(new URL("../guardrails", import.meta.url));
export const installed = ".agentic/guardrails";

// Built from scratch so the maintainer's Git config, agent variables and test runner state cannot leak in.
export const cleanEnv = (home, extra = {}) => ({
  PATH: process.env.PATH, TMPDIR: tmpdir(), HOME: home,
  GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null", GIT_TERMINAL_PROMPT: "0",
  GIT_AUTHOR_NAME: "Test", GIT_AUTHOR_EMAIL: "test@example.com",
  GIT_COMMITTER_NAME: "Test", GIT_COMMITTER_EMAIL: "test@example.com",
  ...extra,
});

export function write(dir, path, content) {
  mkdirSync(dirname(join(dir, path)), { recursive: true });
  writeFileSync(join(dir, path), content);
}

// Every path with its mode, time and contents. `.git` is left out because state is allowed to live there.
export const snapshot = (dir) => readdirSync(dir, { recursive: true })
  .filter((path) => path !== ".git" && !path.startsWith(".git/"))
  .sort()
  .map((path) => {
    const info = lstatSync(join(dir, path));
    const body = info.isSymbolicLink() ? readlinkSync(join(dir, path)) : info.isFile() ? readFileSync(join(dir, path), "base64") : null;
    return [path, info.mode, info.isFile() ? info.mtimeMs : null, body];
  });

export function copyGuardrails(dir) {
  const files = readdirSync(guardrails).filter((name) => name.endsWith(".mjs") || name === "config.json");
  for (const name of files) cpSync(join(guardrails, name), join(dir, installed, name));
}

export function fixture(t, { git = true, branch = "feat/a" } = {}) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "guardrails-")));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const project = join(root, "my project");
  const home = join(root, "home");
  mkdirSync(project);
  mkdirSync(home);
  copyGuardrails(project);
  write(project, "src/app.js", "export const a = 1;\n");
  write(project, "README.md", "# Demo\n");
  const env = cleanEnv(home);

  function runGit(...args) {
    const r = spawnSync("git", args, { cwd: project, env, encoding: "utf8" });
    assert.equal(r.status, 0, `git ${args.join(" ")}: ${r.stderr}`);
    return r.stdout;
  }
  const commitAll = () => { runGit("add", "-A"); runGit("commit", "-qm", "base"); };
  if (git) {
    runGit("init", "-q", "-b", branch);
    commitAll();
  }

  // `cwd` picks the worktree. Each worktree runs its own installed copy, as a real session would.
  function script(name, { args = [], input = "", cwd = project, env: extra = {} } = {}) {
    return new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [join(cwd, installed, name), ...args], { cwd, env: { ...env, ...extra } });
      const out = { stdout: "", stderr: "" };
      child.stdout.setEncoding("utf8").on("data", (chunk) => { out.stdout += chunk; });
      child.stderr.setEncoding("utf8").on("data", (chunk) => { out.stderr += chunk; });
      const timer = setTimeout(() => child.kill("SIGKILL"), 30_000);
      child.on("error", reject);
      child.on("close", (status, signal) => {
        clearTimeout(timer);
        resolve({ status, signal, ...out, output: out.stdout + out.stderr });
      });
      child.stdin.on("error", () => {}); // A script may exit before reading everything.
      child.stdin.end(typeof input === "string" ? input : JSON.stringify(input));
    });
  }
  const guard = (input, options = {}) => script("guard.mjs", { ...options, input });
  const claim = (args, cwd = project) => script("claim.mjs", { args, cwd });
  const config = (values) => write(project, `${installed}/config.json`, JSON.stringify({ test: null, testTimeoutSeconds: 300, allow: [], ...values }));
  return { root, project, home, env, git: runGit, commitAll, script, guard, claim, config };
}

const common = (cwd) => ({ session_id: "s1", cwd, hook_event_name: "PreToolUse" });

// The same shell command as each agent sends it.
export const shell = {
  claude: (command, cwd) => ({ ...common(cwd), tool_name: "Bash", tool_input: { command, description: "Run it" } }),
  codex: (command, cwd) => ({ ...common(cwd), turn_id: "t1", tool_name: "Bash", tool_input: { command } }),
  copilot: (command, cwd) => ({ sessionId: "s1", timestamp: 1, cwd, toolName: "bash", toolArgs: JSON.stringify({ command, description: "Run it" }) }),
  "copilot snake_case": (command, cwd) => ({ ...common(cwd), tool_name: "bash", tool_input: { command } }),
};

export const patch = (...files) => ["*** Begin Patch", ...files.flat(), "*** End Patch", ""].join("\n");

// One edit that puts `text` in `path`, as each agent's tools send it.
export const edits = {
  "claude Write": (path, text) => ({ tool_name: "Write", tool_input: { file_path: path, content: text } }),
  "claude Edit": (path, text) => ({ tool_name: "Edit", tool_input: { file_path: path, old_string: "a", new_string: text } }),
  "claude MultiEdit": (path, text) => ({
    tool_name: "MultiEdit",
    tool_input: { file_path: path, edits: [{ old_string: "a", new_string: "b" }, { old_string: "c", new_string: text }] },
  }),
  "codex add": (path, text) => ({ tool_name: "apply_patch", tool_input: { command: patch(`*** Add File: ${path}`, text.split("\n").map((l) => "+" + l)) } }),
  "codex update": (path, text) => ({
    tool_name: "apply_patch",
    tool_input: { command: patch(`*** Update File: ${path}`, "@@", "-old", text.split("\n").map((l) => "+" + l)) },
  }),
  "copilot create": (path, text) => ({ toolName: "create", toolArgs: JSON.stringify({ path, file_text: text }) }),
  "copilot edit": (path, text) => ({ toolName: "edit", toolArgs: JSON.stringify({ path, old_str: "a", new_str: text }) }),
  "copilot snake_case create": (path, text) => ({ tool_name: "create", tool_input: { path, file_text: text } }),
};

// Runs an async check over many cases, a few at a time, and reports every failing case together.
export async function each(cases, check) {
  const queue = [...cases];
  const failures = [];
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (queue.length) {
      const item = queue.shift();
      try { await check(item); } catch (error) { failures.push(error.message); }
    }
  }));
  assert.equal(failures.length, 0, `${failures.length} case(s) failed:\n${failures.sort().join("\n")}`);
}

// Fake credentials with realistic shape, assembled here so no scanner flags this repository.
const ALNUM = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
export function random(length, seed, alphabet = ALNUM) {
  let out = "";
  for (let i = 0; out.length < length; i++) {
    for (const byte of createHash("sha256").update(`${seed}:${i}`).digest()) out += alphabet[byte % alphabet.length];
  }
  return out.slice(0, length);
}
const pem = (kind) => `-----BEGIN ${kind}` + `PRIVATE KEY-----\n${random(64, kind)}\n${random(64, kind + 2)}\n-----END ${kind}` + "PRIVATE KEY-----";

export const secrets = {
  "AWS access key": "AK" + "IA" + random(16, "aws", "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"),
  "GitHub token": "gh" + "p_" + random(36, "github"),
  "GitHub fine-grained token": "github" + "_pat_" + random(22, "pat") + "_" + random(59, "pat2"),
  "Slack token": "xo" + "xb-" + random(12, "s1", "123456789") + "-" + random(12, "s2", "123456789") + "-" + random(24, "s3"),
  "Stripe live key": "sk" + "_live_" + random(24, "stripe"),
  "Google API key": "AI" + "za" + random(35, "google"),
  "Anthropic key": "sk-" + "ant-api03-" + random(93, "anthropic") + "AA",
  "OpenAI key": "sk-" + random(20, "o1") + "T3Blbk" + "FJ" + random(20, "o2"),
  "OpenAI project key": "sk-" + "proj-" + random(74, "o3") + "T3Blbk" + "FJ" + random(74, "o4"),
  "RSA private key": pem("RSA "),
  "OpenSSH private key": pem("OPENSSH "),
  "PKCS8 private key": pem(""),
};

// The report may name a key's kind and even its public prefix, but never the random part.
export function assertHidden(output, value, label) {
  for (const part of value.match(/[A-Za-z0-9]{12,}/g) ?? []) {
    assert.ok(!output.includes(part.slice(-12)), `${label}: output contains the secret`);
  }
}
