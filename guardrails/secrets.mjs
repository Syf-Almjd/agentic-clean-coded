// Finds credentials in text. Only formats with a recognizable shape, so ordinary code does not trigger.
// Findings carry the value for comparisons. Never print it.

const keyHeader = '-----BEGIN (?:[A-Z0-9]+ ){0,3}PRIVATE KEY(?: BLOCK)?' + '-----';
// The header alone is common in code that handles keys, so something key-like must follow it.
const keyBody = '(?:\\s*$|(?:\\\\r|\\\\n|\\s|")+(?:(?:Proc-Type|DEK-Info|Version|Comment):'
  + '|(?!your|xxx|placeholder|redacted|example)[A-Za-z0-9+/=]{16,}|(?!your|xxx|placeholder|redacted|example|key)[A-Za-z0-9+/=]{3,}[ \\t]*\\r?\\n))';

// Lookaheads are bounded, so a long line cannot make the scan slow.
const patterns = [
  ['private key', new RegExp(keyHeader + keyBody, 'g')],
  ['AWS access key', /\b(?:AKIA|ASIA)[A-Z2-7]{16}\b/g],
  ['AWS secret key', /aws_?secret_?(?:access_?)?key["']?\s*[=:]\s*["']?[A-Za-z0-9/+]{40}(?![A-Za-z0-9/+=])/gi],
  ['GitHub token', /\bgh[pousr]_[A-Za-z0-9]{36,}|\bgithub_pat_[A-Za-z0-9_]{60,}/g],
  ['Slack token', /\bxox[abeoprs]-(?=[A-Za-z-]{0,80}\d)[A-Za-z0-9-]{20,}|\bxapp-\d-[A-Za-z0-9-]{20,}/g],
  ['Slack webhook', /hooks\.slack\.com\/services\/T[A-Z0-9]{6,}\/B[A-Z0-9]{6,}\/[A-Za-z0-9]{20,}/g],
  ['Stripe live key', /\b[sr]k_live_[A-Za-z0-9]{16,}/g],
  ['Google API key', /\bAIza[A-Za-z0-9_-]{35}(?![A-Za-z0-9_-])/g],
  ['Anthropic key', /\bsk-ant-[A-Za-z0-9_-]{24,}/g],
  ['OpenAI key', /\bsk-(?:proj|svcacct|admin)-(?=[a-z_-]{0,80}[A-Z0-9])[A-Za-z0-9_-]{20,}|\bsk-[A-Za-z0-9]{20}T3BlbkFJ[A-Za-z0-9]{20}|\bsk-(?=[a-zA-Z]{0,47}\d)[A-Za-z0-9]{48}\b/g],
];
const placeholder = /example|your[-_]|placeholder|changeme|redacted|xxxxx|00000000|\.\.\.|\*\*\*/i;

export const maxBytes = 1024 * 1024;

// Returns { line, kind, value } for each credential, with line numbers starting at `first`.
export function findSecrets(text, first = 1) {
  const found = [];
  for (const [kind, pattern] of patterns) {
    let line = first;
    let at = 0;
    for (const match of text.matchAll(pattern)) {
      if (placeholder.test(match[0])) continue;
      line += text.slice(at, match.index).split('\n').length - 1;
      at = match.index;
      found.push({ line, kind, value: match[0] });
    }
  }
  return found.sort((a, b) => a.line - b.line);
}
