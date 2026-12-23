import { INDENT_DECREASE, INDENT_INCREASE } from "./keywords";
import { tokenize } from "./lexer";
import { autoUnderscoreAt } from "./autoUnderscore";

export interface OnTypeOptions {
  indentSize: number;
  insertSpaces: boolean;
  autoUnderscoreKeywords: boolean;
}

export interface OnTypeEdit {
  startLine: number;
  startColumn: number;
  endLine: number;
  endColumn: number;
  newText: string;
}

function indentUnit(options: OnTypeOptions): string {
  return options.insertSpaces ? " ".repeat(options.indentSize) : "\t";
}

function firstCodeToken(line: string): string | undefined {
  return tokenize(line).find((token) => token.kind !== "comment" && token.kind !== "docComment" && token.kind !== "newline" && token.kind !== "eof")?.value;
}

export function computeIndentLevel(source: string, line: number): number {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  let indent = 0;
  for (let i = 0; i < line - 1 && i < lines.length; i += 1) {
    const first = firstCodeToken(lines[i] ?? "");
    if (first && INDENT_DECREASE.has(first)) {
      indent = Math.max(0, indent - 1);
    }
    if (first && INDENT_INCREASE.has(first)) {
      indent += 1;
    }
  }
  const current = firstCodeToken(lines[line - 1] ?? "");
  if (current && INDENT_DECREASE.has(current)) {
    indent = Math.max(0, indent - 1);
  }
  return indent;
}

export function indentLine(source: string, line: number, options: OnTypeOptions): string {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const trimmed = (lines[line - 1] ?? "").trim();
  return `${indentUnit(options).repeat(computeIndentLevel(source, line))}${trimmed}`;
}

/**
 * On-type edits for newline indentation, auto-underscore, and closer dedent.
 */
export function onTypeEdits(source: string, line: number, column: number, typed: string, options: OnTypeOptions): OnTypeEdit[] {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const current = lines[line - 1] ?? "";

  if (typed === "\n") {
    const previous = lines[line - 2] ?? current;
    const nextIndent = computeIndentLevel(`${lines.slice(0, line - 1).join("\n")}\n`, line);
    const first = firstCodeToken(previous);
    const level = first && INDENT_INCREASE.has(first) ? nextIndent : computeIndentLevel(source, line);
    return [
      {
        startLine: line,
        startColumn: 1,
        endLine: line,
        endColumn: (lines[line - 1] ?? "").length + 1,
        newText: indentUnit(options).repeat(Math.max(0, level)),
      },
    ];
  }

  if ((typed === " " || typed === ")") && options.autoUnderscoreKeywords) {
    const edit = autoUnderscoreAt(current, typed === " " ? column - 1 : column);
    if (edit) {
      return [
        {
          startLine: line,
          startColumn: edit.startColumn,
          endLine: line,
          endColumn: edit.endColumn,
          newText: edit.newText,
        },
      ];
    }
  }

  if (typed === ")" || typed === "\n") {
    const indented = indentLine(source, line, options);
    if (indented !== current) {
      return [{ startLine: line, startColumn: 1, endLine: line, endColumn: current.length + 1, newText: indented }];
    }
  }

  return [];
}
