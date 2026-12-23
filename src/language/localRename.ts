import { parseMagik } from "./parser";
import { tokenize } from "./lexer";

export interface LocalRenameTarget {
  name: string;
  startLine: number;
  endLine: number;
  occurrences: Array<{ line: number; startColumn: number; endColumn: number }>;
}

/**
 * Find a local variable or parameter rename target inside the enclosing method/proc.
 */
export function findLocalRenameTarget(source: string, line: number, column: number): LocalRenameTarget | undefined {
  const parsed = parseMagik(source);
  const enclosing = parsed.definitions.find(
    (definition) => (definition.kind === "method" || definition.kind === "proc") && line >= definition.range.startLine && line <= definition.range.endLine,
  );
  if (!enclosing) {
    return undefined;
  }
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const current = lines[line - 1] ?? "";
  const tokens = tokenize(current).filter((token) => token.kind === "identifier");
  const hit = tokens.find((token) => column >= token.column && column <= token.column + token.value.length);
  if (!hit) {
    return undefined;
  }
  const name = hit.value;
  const locals = new Set(enclosing.parameters.map((parameter) => parameter.name));
  const body = lines.slice(enclosing.range.startLine - 1, enclosing.range.endLine).join("\n");
  for (const match of body.matchAll(/\b_local\s+([A-Za-z_!][\w!?]*)/g)) {
    if (match[1]) {
      locals.add(match[1]);
    }
  }
  if (!locals.has(name)) {
    return undefined;
  }
  const occurrences: LocalRenameTarget["occurrences"] = [];
  for (let i = enclosing.range.startLine; i <= enclosing.range.endLine; i += 1) {
    const text = lines[i - 1] ?? "";
    for (const token of tokenize(text)) {
      if (token.kind === "identifier" && token.value === name) {
        occurrences.push({ line: i, startColumn: token.column, endColumn: token.column + token.value.length });
      }
    }
  }
  return { name, startLine: enclosing.range.startLine, endLine: enclosing.range.endLine, occurrences };
}

export function applyLocalRename(source: string, target: LocalRenameTarget, newName: string): string {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  for (const occurrence of [...target.occurrences].reverse()) {
    const line = lines[occurrence.line - 1] ?? "";
    lines[occurrence.line - 1] = `${line.slice(0, occurrence.startColumn - 1)}${newName}${line.slice(occurrence.endColumn - 1)}`;
  }
  return lines.join(source.includes("\r\n") ? "\r\n" : "\n");
}
