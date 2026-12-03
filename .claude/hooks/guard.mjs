// PreToolUse(Bash): block destructive commands unless an approved 4-destructive claim exists on this branch.
import { input, block, branch, claimsForBranch } from "./lib.mjs";

// Text written to a file with `cat > f <<EOF` or `tee f <<EOF` is not executed, so drop those heredoc bodies.
// Heredocs fed to bash, psql, etc. are kept and checked.
const stripWrittenHeredocs = (s) =>
  s.replace(/^([^\n]*\b(?:cat|tee)\b[^\n]*<<-?\s*['"]?(\w+)['"]?[^\n]*\n)[\s\S]*?\n\2[ \t]*(?=\n|$)/gm, "$1$2");
const cmd = stripWrittenHeredocs(input().tool_input?.command ?? "");
const patterns = [
  /terraform\s+(destroy|apply\b.*-destroy)/,
  /kubectl\s+delete/, /helm\s+uninstall/, /docker\s+(volume\s+rm|system\s+prune)/, /docker\s+compose\s+down\s+.*-v/,
  /git\s+push\s+.*(--force|-f\b)/, /git\s+reset\s+--hard/, /rm\s+-rf\s+(\/|~|\$HOME|\.\.)/,
  /\b(pnpm|npm|yarn)\b[^\n"]*\bmigrate:down/,
];
// SQL keywords only count when the command runs a database client.
// Writing a migration file that contains them (heredoc, echo) is allowed.
const sqlClient = /\b(psql|pg_restore|mysql|sqlite3|cockroach)\b|docker\s+(compose\s+)?exec\b.*\b(postgres|db)\b/;
const sqlDanger = [/\bDROP\s+(TABLE|DATABASE|SCHEMA)\b/i, /\bTRUNCATE\b/i, /\bDELETE\s+FROM\s+\w+\s*;/i];
const hit = patterns.find((p) => p.test(cmd)) ?? (sqlClient.test(cmd) ? sqlDanger.find((p) => p.test(cmd)) : undefined);
if (hit) {
  const approved = claimsForBranch(branch()).some((c) => /Type:\s*4-destructive/.test(c.text) && /Approved-by:\s*\S+/.test(c.text));
  if (!approved) block(`Blocked by hard rule 1: destructive command (${hit}). Needs a 4-destructive claim with "Approved-by: <human>" on this branch.`);
}
