// PreToolUse(Edit|Write|MultiEdit): when this branch holds a claim, only allow edits in its lane or shared paths.
import { input, block, branch, claimsForBranch, ownership, rel } from "./lib.mjs";

const file = input().tool_input?.file_path;
if (!file) process.exit(0);
const claims = claimsForBranch(branch());
if (claims.length === 0) process.exit(0); // no claim = solo mode, nothing to enforce
const path = rel(file);
const { shared, lanes } = ownership();
const allowed = [...shared, ...claims.flatMap((c) => lanes[c.lane] ?? [])];
const matches = (p) => path === p || path.startsWith(p.endsWith("/") ? p : `${p}/`);
if (!allowed.some(matches)) {
  block(`Blocked by hard rule 2: ${path} is outside your lane(s) ${claims.map((c) => c.lane).join(", ")}. Report it to the orchestrator instead.`);
}
