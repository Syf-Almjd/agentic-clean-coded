// Splits a shell command line into the simple commands it runs, so quoted text is not mistaken for a command.
// Covers quotes, escapes, separators, pipes, subshells, substitutions, redirects, heredocs and case patterns.
//
// A word has `text` (quotes removed) and `target`, where characters that quotes made literal ($ * ~ and so on) are \0.
// Expansions stay as written: $HOME, ${HOME} or $(pwd).

const keywords = new Set(['if', 'then', 'else', 'elif', 'do', 'while', 'until', '!', '{', 'coproc']);
const special = /[$*?~[\]{}`]/g;
const ansi = { n: '\n', t: '\t', r: '\r', a: '\x07', b: '\b', e: '\x1b', f: '\f', v: '\v' };

// Raised when a command is nested too deeply to check.
export class TooComplex extends Error {}

export const newState = () => ({ budget: 1e7, depth: 0 });

export function parse(text, scope, state) {
  const commands = [];
  new Parser(text, commands, state).list(undefined, scope);
  return commands;
}

class Parser {
  constructor(text, commands, state) {
    state.budget -= text.length + 1;
    if (state.budget < 0) throw new TooComplex('command is too complex');
    Object.assign(this, { text, commands, state, at: 0, word: null, heredocs: [] });
  }

  add(value, literal = false) {
    this.word ??= { text: '', target: '', quoted: false };
    this.word.text += value;
    this.word.target += literal ? value.replace(special, '\0') : value;
  }

  quote() {
    this.add('');
    this.word.quoted = true;
  }

  // Reads commands up to `close`. With `discard` the words are data, such as an array, but substitutions still run.
  list(close, scope, discard = false) {
    if (++this.state.depth > 200) throw new TooComplex('command is nested too deeply');
    const outer = this.word;
    this.word = null;
    let pipe = null;
    let redirect = null;
    let cases = 0;
    let command;
    const fresh = () => { command = { words: [], stdin: null, from: pipe, scope }; };
    const endWord = () => {
      const { word } = this;
      this.word = null;
      if (!word) return;
      if (redirect) {
        if (redirect.kind === 'string') command.stdin = word.text;
        else if (redirect.kind === 'heredoc') this.heredocs.push({ command, word, strip: redirect.strip, scope });
        redirect = null;
        return;
      }
      const { words } = command;
      words.push(word);
      if (word.quoted) return;
      if (words.length === 1 && cases && word.text === 'esac') cases--;
      else if (words.length === 3 && words[0].text === 'case' && word.text === 'in') cases++;
      else if (!(words.length === 1 && keywords.has(word.text)) && !(word.text === '{' && words[0].text === 'function')) return;
      command.words = [];
    };
    const finish = piped => {
      endWord();
      redirect = null;
      pipe = piped ? command : null;
      if (command.words.length && !discard) this.commands.push(command);
      fresh();
    };
    fresh();

    for (;;) {
      const c = this.text[this.at];
      const next = this.text[this.at + 1];
      if (c === undefined) { finish(); break; }
      if (c === '\n') { finish(); this.at++; this.readHeredocs(); }
      else if (c === ' ' || c === '\t' || c === '\r') { endWord(); this.at++; }
      else if (c === '#' && !this.word) while (this.at < this.text.length && this.text[this.at] !== '\n') this.at++;
      else if (c === ';') { finish(); this.at++; }
      else if (c === '&' && next === '>') { endWord(); this.at++; }
      else if (c === '&') { finish(); this.at += next === '&' ? 2 : 1; }
      else if (c === '|') { finish(next !== '|'); this.at += next === '|' || next === '&' ? 2 : 1; }
      else if (c === '(') {
        const before = this.word?.text.at(-1);
        this.at++;
        if (before && '=@?+*!'.includes(before)) { this.list(')', scope, true); this.add('()', true); }
        else { finish(); this.list(')', { parent: scope }); }
      } else if (c === ')') {
        if (close === ')' && !cases) { finish(); this.at++; break; }
        endWord();
        fresh(); // A case pattern, or a stray parenthesis.
        this.at++;
      } else if (c === '<' || c === '>') {
        if (this.word && !this.word.quoted && /^\d+$/.test(this.word.text)) this.word = null; // 2>file
        if (next === '(') { this.at += 2; this.list(')', { parent: scope }); this.add('/dev/fd/63'); continue; }
        endWord();
        const operator = /^(<<<|<<-|<<|<>|<&|<|>>|>\||>&|>)/.exec(this.text.slice(this.at, this.at + 3))[0];
        this.at += operator.length;
        redirect = { kind: operator === '<<<' ? 'string' : operator.startsWith('<<') ? 'heredoc' : 'file', strip: operator === '<<-' };
      } else this.piece(scope);
    }
    this.word = outer;
    this.state.depth--;
  }

  // One quoted part, escape, expansion or plain character of a word.
  piece(scope) {
    const c = this.text[this.at];
    const next = this.text[this.at + 1];
    if (c === '\\') {
      this.at += 2;
      if (next === '\r' && this.text[this.at] === '\n') this.at++;
      else if (next !== '\n' && next !== undefined) { this.quote(); this.add(next, true); }
    } else if (c === "'") {
      const end = this.text.indexOf("'", this.at + 1);
      const stop = end < 0 ? this.text.length : end;
      this.quote();
      this.add(this.text.slice(this.at + 1, stop), true);
      this.at = stop + 1;
    } else if (c === '"' || (c === '$' && next === '"')) {
      this.at += c === '$' ? 2 : 1;
      this.quote();
      this.double('"', scope);
    } else if (c === '$' && next === "'") this.ansiQuote();
    else if (c === '$' || c === '`') this.expansion(scope);
    else { this.add(c); this.at++; }
  }

  ansiQuote() {
    this.quote();
    this.at += 2;
    while (this.at < this.text.length && this.text[this.at] !== "'") {
      const code = /^\\(?:x([0-9a-fA-F]{1,2})|u([0-9a-fA-F]{1,4})|([0-7]{1,3})|([\s\S]))/.exec(this.text.slice(this.at, this.at + 6));
      if (!code) { this.add(this.text[this.at++], true); continue; }
      const number = code[1] ?? code[2];
      const value = number ? parseInt(number, 16) : code[3] ? parseInt(code[3], 8) : null;
      this.add(value === null ? ansi[code[4]] ?? code[4] : String.fromCharCode(value), true);
      this.at += code[0].length;
    }
    this.at++;
  }

  // Text where only $, backticks and some escapes are special: double quotes, heredocs, ${...} and $((...)).
  double(close, scope) {
    while (this.at < this.text.length) {
      const c = this.text[this.at];
      if (c === close) { this.at++; return; }
      if (c === '\\' && '$`"\\\n'.includes(this.text[this.at + 1] ?? ' ')) {
        if (this.text[this.at + 1] !== '\n') this.add(this.text[this.at + 1], true);
        this.at += 2;
      } else if (c === '$' || c === '`') this.expansion(scope);
      else { this.add(c, true); this.at++; }
    }
  }

  expansion(scope) {
    const start = this.at;
    const rest = this.text.slice(start, start + 3);
    if (rest[0] === '`') {
      let end = start + 1;
      while (end < this.text.length && this.text[end] !== '`') end += this.text[end] === '\\' ? 2 : 1;
      this.nested(this.text.slice(start + 1, end).replace(/\\([`$\\])/g, '$1')).list(undefined, { parent: scope });
      this.at = end + 1;
    } else if (rest === '$((' && this.balanced(start + 1, '(', ')')?.endsWith('))')) {
      const body = this.balanced(start + 1, '(', ')');
      this.nested(body.slice(2, -2)).double(undefined, scope);
      this.at = start + 1 + body.length;
    } else if (rest.startsWith('$(')) {
      this.at += 2;
      this.list(')', { parent: scope });
    } else if (rest.startsWith('${')) {
      const body = this.balanced(start + 1, '{', '}') ?? this.text.slice(start + 1);
      this.nested(body.slice(1, -1)).double(undefined, scope);
      this.at = start + 1 + body.length;
    } else this.at++;
    this.add(this.text.slice(start, this.at));
  }

  nested(text) {
    if (this.state.depth > 200) throw new TooComplex('command is nested too deeply');
    return new Parser(text, this.commands, this.state);
  }

  balanced(start, open, close) {
    let level = 0;
    for (let i = start; i < this.text.length; i++) {
      if (this.text[i] === '\\') i++;
      else if (this.text[i] === open) level++;
      else if (this.text[i] === close && --level === 0) return this.text.slice(start, i + 1);
    }
    return null;
  }

  readHeredocs() {
    for (const { command, word, strip, scope } of this.heredocs.splice(0)) {
      const lines = [];
      while (this.at < this.text.length) {
        let end = this.text.indexOf('\n', this.at);
        if (end < 0) end = this.text.length;
        let line = this.text.slice(this.at, end);
        this.at = end + 1;
        if (strip) line = line.replace(/^\t+/, '');
        if (line.replace(/\r$/, '') === word.text) break;
        lines.push(line + '\n');
      }
      command.stdin = lines.join('');
      if (word.quoted) continue;
      const body = this.nested(command.stdin);
      body.add('');
      body.double(undefined, scope);
      command.stdin = body.word.text;
    }
  }
}
