import { tokenize } from "./lexer";

export const AUTO_UNDERSCORE_KEYWORDS = [
  "method",
  "endmethod",
  "if",
  "then",
  "elif",
  "else",
  "endif",
  "loop",
  "endloop",
  "local",
  "return",
  "true",
  "false",
  "unset",
  "self",
  "super",
  "pragma",
  "package",
  "block",
  "endblock",
  "proc",
  "endproc",
  "try",
  "when",
  "endtry",
  "protect",
  "protection",
  "endprotect",
  "finally",
  "for",
  "over",
  "while",
  "leave",
  "continue",
  "private",
  "iter",
  "abstract",
  "global",
  "dynamic",
  "constant",
  "import",
  "clone",
  "thisthread",
  "maybe",
  "catch",
  "endcatch",
  "throw",
  "lock",
  "endlock",
  "handling",
  "default",
] as const;

const KEYWORD_SET = new Set<string>(AUTO_UNDERSCORE_KEYWORDS);

export interface AutoUnderscoreEdit {
  startColumn: number;
  endColumn: number;
  newText: string;
}

/**
 * Prefix a bare Magik keyword with `_` when the user types space or newline.
 * Leaves `.method`, `foo_if`, strings, and comments unchanged.
 */
export function autoUnderscoreAt(line: string, column: number): AutoUnderscoreEdit | undefined {
  const prefix = line.slice(0, Math.max(0, column - 1));
  const match = /(?:^|[^A-Za-z0-9_!?])([A-Za-z][A-Za-z0-9_]*)$/.exec(prefix);
  if (!match?.[1]) {
    return undefined;
  }
  const word = match[1];
  if (!KEYWORD_SET.has(word)) {
    return undefined;
  }
  const startColumn = prefix.length - word.length + 1;
  if (startColumn > 1 && /[A-Za-z0-9_!?]/.test(line[startColumn - 2] ?? "")) {
    return undefined;
  }
  if (startColumn > 1 && line[startColumn - 2] === ".") {
    return undefined;
  }
  if (isInsideStringOrComment(line, startColumn - 1)) {
    return undefined;
  }
  return { startColumn, endColumn: startColumn + word.length, newText: `_${word}` };
}

export function autoUnderscoreLine(line: string): string {
  const edit = autoUnderscoreAt(`${line} `, line.length + 1);
  if (!edit) {
    return line;
  }
  return `${line.slice(0, edit.startColumn - 1)}${edit.newText}${line.slice(edit.endColumn - 1)}`;
}

function isInsideStringOrComment(line: string, index: number): boolean {
  const tokens = tokenize(line);
  return tokens.some(
    (token) =>
      (token.kind === "string" || token.kind === "comment" || token.kind === "docComment" || token.kind === "regex") &&
      index >= token.start &&
      index < token.end,
  );
}
