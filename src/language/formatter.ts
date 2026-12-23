import { INDENT_DECREASE, INDENT_INCREASE } from "./keywords";
import { tokenize } from "./lexer";
import { formatOperators } from "./operators";

export interface FormatOptions {
  indentSize: number;
  insertSpaces: boolean;
  dollarOnOwnLine: boolean;
  formatOperators?: boolean;
  trimTrailingWhitespace?: boolean;
  insertFinalNewline?: boolean;
}

export const DEFAULT_FORMAT_OPTIONS: FormatOptions = {
  indentSize: 4,
  insertSpaces: true,
  dollarOnOwnLine: false,
  formatOperators: false,
  trimTrailingWhitespace: true,
  insertFinalNewline: true,
};

function indentUnit(options: FormatOptions): string {
  return options.insertSpaces ? " ".repeat(options.indentSize) : "\t";
}

function firstCodeToken(line: string): string | undefined {
  const tokens = tokenize(line).filter((token) => token.kind !== "newline" && token.kind !== "eof" && token.kind !== "comment" && token.kind !== "docComment");
  return tokens[0]?.value;
}

function stripTrailingComment(line: string): string {
  const tokens = tokenize(line);
  const comment = tokens.find((token) => token.kind === "comment" || token.kind === "docComment");
  if (!comment) {
    return line;
  }
  return line.slice(0, comment.start);
}

function finish(lines: string[], newline: string, options: FormatOptions): string {
  const trimmed = options.trimTrailingWhitespace === false ? lines : lines.map((line) => line.replace(/[ \t]+$/g, ""));
  let text = trimmed.join(newline);
  if (options.insertFinalNewline !== false && !text.endsWith(newline)) {
    text += newline;
  }
  return text;
}

/**
 * Reindent Magik source using block keywords. Existing blank lines are kept.
 * `$` terminators can be moved onto their own line when requested.
 */
export function formatMagik(source: string, options: FormatOptions = DEFAULT_FORMAT_OPTIONS): string {
  const newline = source.includes("\r\n") ? "\r\n" : "\n";
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const unit = indentUnit(options);
  let indent = 0;
  const formatted: string[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed.length === 0) {
      formatted.push("");
      continue;
    }

    const code = stripTrailingComment(trimmed).trim();
    const first = firstCodeToken(code) ?? firstCodeToken(trimmed);
    if (first && INDENT_DECREASE.has(first)) {
      indent = Math.max(0, indent - 1);
    }

    const body = options.formatOperators ? formatOperators(trimmed) : trimmed;
    if (options.dollarOnOwnLine && /\$\s*$/.test(stripTrailingComment(trimmed)) && first !== "$") {
      const withoutDollar = body.replace(/\s*\$\s*$/, "");
      formatted.push(`${unit.repeat(indent)}${withoutDollar}`);
      formatted.push(`${unit.repeat(indent)}$`);
    } else {
      formatted.push(`${unit.repeat(indent)}${body}`);
    }

    if (first && INDENT_INCREASE.has(first)) {
      indent += 1;
    }
  }

  return finish(formatted, newline, options);
}

export function indentMagik(source: string, options: FormatOptions = DEFAULT_FORMAT_OPTIONS): string {
  return formatMagik(source, { ...options, formatOperators: false });
}

export function formatMagikRange(source: string, startLine: number, endLine: number, options: FormatOptions = DEFAULT_FORMAT_OPTIONS): string {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const before = lines.slice(0, startLine - 1);
  const target = lines.slice(startLine - 1, endLine);
  const after = lines.slice(endLine);
  const formattedTarget = formatMagik(target.join("\n"), { ...options, insertFinalNewline: false }).replace(/\n$/, "").split("\n");
  return [...before, ...formattedTarget, ...after].join(source.includes("\r\n") ? "\r\n" : "\n");
}
