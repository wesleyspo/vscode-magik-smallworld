import { parseMagik } from "./parser";

export interface PragmaEdit {
  startLine: number;
  endLine: number;
  newText: string;
}

const DEFAULT_PRAGMA = "_pragma(classify_level=basic, topic={})";

/**
 * Insert a default `_pragma` above the method at LINE, or refresh an existing one.
 */
export function insertOrUpdatePragma(source: string, line: number): PragmaEdit | undefined {
  const parsed = parseMagik(source);
  const method = parsed.definitions.find(
    (definition) => definition.kind === "method" && line >= definition.range.startLine && line <= definition.range.endLine,
  );
  if (!method) {
    return undefined;
  }

  const lines = source.replace(/\r\n/g, "\n").split("\n");
  if (method.pragma) {
    const pragmaLine = method.pragma.line;
    const current = lines[pragmaLine - 1] ?? "";
    const indent = current.match(/^\s*/)?.[0] ?? "";
    const classify = method.pragma.classifyLevel ?? "basic";
    const topics = method.pragma.topics.length > 0 ? method.pragma.topics.join(", ") : "";
    return {
      startLine: pragmaLine,
      endLine: pragmaLine,
      newText: `${indent}_pragma(classify_level=${classify}, topic={${topics}})`,
    };
  }

  const methodLine = method.range.startLine;
  const current = lines[methodLine - 1] ?? "";
  const indent = current.match(/^\s*/)?.[0] ?? "";
  return {
    startLine: methodLine,
    endLine: methodLine,
    newText: `${indent}${DEFAULT_PRAGMA}\n${current}`,
  };
}
