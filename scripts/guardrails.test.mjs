// Commands are only text on stdin here. Nothing in these tables is ever executed.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { each, fixture, guardrails, installed, shell, snapshot, write } from "./guardrails-helpers.mjs";

const block = {
  "force push": [
    "git push --force", "git push --force origin main", "git push origin main --force", "git push -f", "git push -f origin main",
    "git push -uf origin main", "git push --force-with-lease", "git push --force-with-lease=main origin main",
    "git push origin +main", "git push origin +HEAD:main",
  ],
  "lost work": [
    "git reset --hard", "git reset --hard HEAD~1", "git reset HEAD~1 --hard", "git clean -f", "git clean -fd", "git clean -xdf",
    "git clean -d -f", "git clean --force", "git branch -D old", "git checkout .", "git checkout -- .", "git checkout HEAD -- .",
    "git restore .", "git restore -- .", "git restore --source=HEAD~1 .",
  ],
  rm: [
    "rm -rf /", "rm -rf ~", "rm -rf $HOME", 'rm -rf "$HOME"', "rm -rf ${HOME}", "rm -rf ..", "rm -rf .", "rm -rf *",
    "rm -fr /", "rm -r -f /", "rm -f -r ~", "rm -Rf /", "rm --recursive --force /", "rm -rfv /", "rm -rf -- /", "rm -rf ~/",
    "rm -rf ./", "rm -rf ../", "rm -rf /*", "rm -rf build /", "/bin/rm -rf /",
  ],
  infrastructure: [
    "terraform destroy", "terraform destroy -auto-approve", "terraform -chdir=infra destroy", "terraform apply -destroy",
    "terraform apply -auto-approve -destroy", "kubectl delete ns prod", "kubectl -n prod delete pod api", "helm uninstall api",
    "helm -n prod uninstall api", "docker volume rm pgdata", "docker system prune", "docker system prune -af",
    "docker compose down -v", "docker compose down --volumes", "docker compose -f dev.yml down -v", "docker-compose down -v",
  ],
  SQL: [
    'psql -c "DROP TABLE users"', 'psql -c "drop table users"', "psql app -c 'TRUNCATE users'", 'mysql -e "DELETE FROM users"',
    'sqlite3 app.db "DELETE FROM users;"', 'echo "DROP TABLE users" | psql app', "psql app <<EOF\nDROP TABLE users;\nEOF",
    'psql -c "SELECT 1; DROP TABLE users"', "docker compose exec db psql -c 'DROP DATABASE app'",
    'psql -c "DELETE FROM a WHERE id = 1; DELETE FROM b"',
  ],
  chaining: [
    "npm test && git reset --hard", "npm test&&git reset --hard", "npm test; rm -rf ~", "false || git push --force", "true | git push -f",
    "sleep 1 & git reset --hard", "npm test\ngit reset --hard", "git push \\\n  --force", "echo $(git reset --hard)",
    'echo "$(git reset --hard)"', "echo `git reset --hard`", "(git reset --hard)", "(cd src && git clean -fd)", "{ git reset --hard; }",
    "if true; then rm -rf /; fi", "for d in a b; do git -C $d reset --hard; done", 'git commit -m "$(git reset --hard)"',
    'git commit -m "safe" && git push --force', "git commit -m 'it''s' ; git reset --hard", 'echo "a \\" b" && git reset --hard',
  ],
  wrapping: [
    "git -C ../other reset --hard", 'git -C "my dir" push --force', "git -c core.pager=cat push --force", "git --no-pager reset --hard",
    'bash -c "git reset --hard"', "sh -c 'rm -rf /'", 'bash -lc "npm test && git push -f"', `bash -c "bash -c 'git reset --hard'"`,
    "sudo rm -rf /", "sudo -u root rm -rf /", "sudo -E terraform destroy", "CI=1 git push --force", "A=1 B='x y' git reset --hard",
    "env CI=1 git push --force", "/usr/bin/git reset --hard", "command git reset --hard", 'eval "git reset --hard"',
    'git reset "--hard"', "git 'push' '--force'", "time git reset --hard", "nohup terraform destroy",
  ],
  heredocs: [
    "bash <<'EOF'\ngit reset --hard\nEOF", "bash <<EOF\nrm -rf /\nEOF", "sh <<-EOF\n\tgit push --force\n\tEOF",
    "cat <<'EOF' | bash\ngit reset --hard\nEOF", "cat > a.txt <<'EOF'\nhello\nEOF\ngit reset --hard",
    "cat > a.txt <<'EOF' && git reset --hard\nhello\nEOF",
  ],
};

const allow = {
  git: [
    "git status", "git push", "git push -u origin feat/force-field", "git push --follow-tags", "git push origin HEAD:main",
    "git push origin fix-f", "git reset --soft HEAD~1", "git reset HEAD src/a.js", "git clean -n", "git clean -nd", "git branch -d old",
    "git branch -a", "git checkout main", "git checkout -b feat/x", "git checkout -- src/a.js", "git checkout main -- .github/workflows",
    "git restore src/a.js", "git restore ./src/a.js", "git stash", "git diff --stat | cat", "git -C ../other status",
  ],
  rm: [
    "rm a.txt", "rm -f a.txt", "rm -rf node_modules", "rm -rf ./build dist", "rm -rf .cache", "rm -rf dist/*", "rm -rf /tmp/demo-1",
    'rm -rf "$HOME/.cache/demo"', "rm -rf ../other/build", "rm -r build",
  ],
  infrastructure: [
    "terraform plan", "terraform apply", "terraform fmt", "kubectl get pods", "kubectl apply -f delete.yaml", "helm list",
    "helm upgrade api ./chart", "docker volume ls", "docker compose down", "docker compose up -d", "docker compose logs -f api",
    "docker run -v data:/data app",
  ],
  SQL: [
    'psql -c "SELECT * FROM users"', 'psql -c "DELETE FROM users WHERE id = 1"', 'echo "DROP TABLE users"', "cat migrations/drop_table.sql",
    "grep -rn 'DROP TABLE' migrations", 'grep "TRUNCATE" src | head', "psql -c \"SELECT 'x' AS dropped\"",
  ],
  mentions: [
    'git commit -m "block rm -rf /"', "git commit -m 'stop git push --force; rm -rf ~'", 'git commit -m "a && git reset --hard"',
    'git commit -m "first" -m "kubectl delete is blocked"', "git commit -m 'explain $(git reset --hard)'",
    "git commit -m \"$(cat <<'EOF'\nBlock git reset --hard\n\nand rm -rf /\nEOF\n)\"", 'grep "git reset --hard" docs',
    "grep -rn 'git push --force' . | head -5", 'rg "terraform destroy" docs', 'git log --grep="push --force"',
    'echo "never run git reset --hard"', "printf 'git clean -fd\\n' >> notes.txt", "npm test # not rm -rf /",
    'gh pr create --title "Guard" --body "Blocks terraform destroy"', "sed -n '/git reset --hard/p' docs/rules.md",
  ],
  heredocs: [
    "cat > m.sql <<EOF\nDROP TABLE users;\nEOF", "cat > ci.sh <<'EOF'\ngit reset --hard\nrm -rf /\nEOF", "cat <<'EOF' > ci.sh\ngit push --force\nEOF",
    "tee ci.sh <<'EOF'\nkubectl delete ns x\nEOF", "tee -a ci.sh > /dev/null <<-EOF\n\tterraform destroy\n\tEOF",
    "cat > a.txt <<'EOF'\nrm -rf /\nEOF\necho done",
  ],
};

for (const [agent, shape] of Object.entries(shell)) {
  const extra = (project) => (agent === "claude" ? { CLAUDE_PROJECT_DIR: project } : {});
  for (const [group, commands] of Object.entries(block)) {
    test(`guard blocks ${group} (${agent})`, async (t) => {
      const { project, guard } = fixture(t);
      const before = snapshot(project);
      await each(commands, async (command) => {
        const r = await guard(shape(command, project), { env: extra(project) });
        assert.equal(r.status, 2, `should block (exit ${r.status}): ${command}`);
        assert.ok(r.stderr.trim(), `no reason on stderr: ${command}`);
      });
      assert.deepEqual(snapshot(project), before);
    });
  }
  for (const [group, commands] of Object.entries(allow)) {
    test(`guard allows safe ${group} (${agent})`, async (t) => {
      const { project, guard } = fixture(t);
      await each(commands, async (command) => {
        const r = await guard(shape(command, project), { env: extra(project) });
        assert.equal(r.status, 0, `should allow (exit ${r.status}): ${command}\n  ${r.stderr.trim()}`);
      });
    });
  }
}

test("allow accepts exact command strings only", async (t) => {
  const { project, guard, config } = fixture(t);
  config({ allow: ["docker compose down -v"] });
  const status = async (command) => (await guard(shell.claude(command, project))).status;
  assert.equal(await status("docker compose down -v"), 0);
  assert.equal(await status("docker compose down -v && git reset --hard"), 2);
  assert.equal(await status("docker compose -f prod.yml down -v"), 2);
  assert.equal(await status("docker volume rm pgdata"), 2);
});

test("the shipped config starts with no test command and nothing allowed", () => {
  const config = JSON.parse(readFileSync(join(guardrails, "config.json"), "utf8"));
  assert.deepEqual(config, { test: null, testTimeoutSeconds: 300, allow: [] });
});

test("malformed stdin warns and never crashes", async (t) => {
  const { guard } = fixture(t);
  await each(["", "not json", '{"tool_name":"Bash"', "null", "42", "[]", '"text"'], async (input) => {
    const r = await guard(input);
    assert.equal(r.status, 0, `exit ${r.status} for ${JSON.stringify(input)}: ${r.stderr}`);
    assert.ok(r.stderr.trim(), `no warning for ${JSON.stringify(input)}`);
    assert.doesNotMatch(r.stderr, /^\s+at .+:\d+:\d+\)?$/m, `stack trace for ${JSON.stringify(input)}`);
  });
});

test("unknown tools and missing fields are ignored", async (t) => {
  const { guard } = fixture(t);
  const inputs = [{}, { tool_name: "Read", tool_input: { file_path: "a" } }, { tool_name: "Bash" }, { tool_name: "Bash", tool_input: {} },
    { tool_name: "Write", tool_input: {} }, { toolName: "view", toolArgs: "{}" }];
  await each(inputs, async (input) => {
    const r = await guard(input);
    assert.equal(r.status, 0, `exit ${r.status} for ${JSON.stringify(input)}: ${r.stderr}`);
  });
});

test("unreadable tool arguments or config are reported, not swallowed", async (t) => {
  const { project, guard } = fixture(t);
  const broken = await guard({ toolName: "bash", toolArgs: '{"command":' });
  assert.ok([0, 2].includes(broken.status), `exit ${broken.status}`);
  assert.ok(broken.stderr.trim(), "broken toolArgs gave no warning");
  write(project, `${installed}/config.json`, "{ not json");
  const r = await guard(shell.claude("git reset --hard", project));
  assert.ok([0, 2].includes(r.status), `exit ${r.status}`);
  assert.ok(r.stderr.trim(), "broken config.json gave no message");
});

test("the guard still protects a folder without Git", async (t) => {
  const { project, guard } = fixture(t, { git: false });
  assert.equal((await guard(shell.claude("rm -rf ~", project))).status, 2);
  assert.equal((await guard(shell.claude("npm test", project))).status, 0);
  assert.equal((await guard({ tool_name: "Write", tool_input: { file_path: "a.js", content: "x" } })).status, 0);
});

// Hook files differ per agent, so collect every configured entry instead of assuming one layout.
function hookEntries(config) {
  const entries = [];
  const visit = (value, event, matcher) => {
    if (Array.isArray(value)) value.forEach((item) => visit(item, event, matcher));
    else if (value && typeof value === "object") {
      const command = value.command ?? value.bash;
      if (typeof command === "string") entries.push({ event, matcher: value.matcher ?? matcher, command, timeout: value.timeout ?? value.timeoutSec });
      else Object.values(value).forEach((item) => visit(item, event, value.matcher ?? matcher));
    }
  };
  for (const [event, value] of Object.entries(config.hooks)) visit(value, event.toLowerCase());
  return entries;
}

const tools = {
  claude: ["Bash", "Edit", "Write", "MultiEdit"],
  codex: ["Bash", "apply_patch"],
  copilot: ["bash", "create", "edit"],
};

for (const [agent, names] of Object.entries(tools)) {
  test(`the ${agent} hook file wires the installed scripts and they run from the project`, (t) => {
    const { project, env } = fixture(t);
    const entries = hookEntries(JSON.parse(readFileSync(join(guardrails, `hooks.${agent}.json`), "utf8")));
    for (const { command } of entries) {
      const paths = [...command.matchAll(/\.agentic\/guardrails\/([\w.-]+)/g)];
      assert.ok(paths.length, `hook does not use ${installed}: ${command}`);
      for (const [, name] of paths) assert.ok(existsSync(join(guardrails, name)), `missing file: ${name}`);
    }
    const run = (entry, input, cwd = project) => spawnSync("bash", ["-c", entry.command], {
      cwd, input: JSON.stringify(input), encoding: "utf8", timeout: 20_000,
      env: agent === "claude" ? { ...env, CLAUDE_PROJECT_DIR: project } : env,
    });
    const pre = entries.filter((e) => e.event === "pretooluse" && e.command.includes("guard.mjs"));
    for (const name of names) {
      assert.ok(pre.some((e) => !e.matcher || e.matcher === "*" || new RegExp(`^(?:${e.matcher})$`).test(name)), `no guard for ${name}`);
    }
    const blocked = run(pre[0], shell[agent]("git reset --hard", project));
    assert.equal(blocked.status, 2, blocked.stderr);
    const stop = entries.filter((e) => e.event.endsWith("stop") && e.command.includes("stop.mjs"));
    assert.equal(stop.length, 1, "expected one stop hook");
    assert.ok(stop[0].timeout === undefined || stop[0].timeout >= 300, "the hook times out before the default test timeout");
    const quiet = run(stop[0], { hook_event_name: "Stop", cwd: project });
    assert.equal(quiet.status, 0, quiet.stderr);
    if (agent !== "copilot") { // Agents may start a hook from a subfolder of the project.
      mkdirSync(join(project, "src/deep"));
      const nested = run(pre[0], shell[agent]("git reset --hard", join(project, "src/deep")), join(project, "src/deep"));
      assert.equal(nested.status, 2, `from a subfolder: ${nested.stderr}`);
    }
  });
}

test("the guardrails README says they are not a sandbox", () => {
  assert.match(readFileSync(join(guardrails, "README.md"), "utf8"), /sandbox/i);
});
