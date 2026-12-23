import { parseMagik } from "./parser";

export type TransmitKind = "method" | "exemplar" | "block" | "proc" | "global" | "statement" | "region";

export interface TransmitChunk {
  kind: TransmitKind;
  startLine: number;
  endLine: number;
  text: string;
}

function linesOf(source: string): string[] {
  return source.replace(/\r\n/g, "\n").split("\n");
}

function ensureDollar(text: string): string {
  const trimmed = text.replace(/\s+$/, "");
  if (trimmed.endsWith("$")) {
    return `${trimmed}\n`;
  }
  return `${trimmed}$\n`;
}

function expandPragmaAndDocs(lines: string[], startLine: number): number {
  let line = startLine;
  while (line > 1) {
    const previous = lines[line - 2]?.trim() ?? "";
    if (previous.startsWith("_pragma") || previous.startsWith("##") || previous.startsWith("#") || previous.length === 0) {
      line -= 1;
      if (previous.startsWith("_pragma") || previous.startsWith("##")) {
        continue;
      }
      if (previous.length === 0) {
        const look = lines[line - 2]?.trim() ?? "";
        if (look.startsWith("_pragma") || look.startsWith("##") || look.startsWith("_private") || look.startsWith("_abstract") || look.startsWith("_iter")) {
          continue;
        }
        line += 1;
        break;
      }
      continue;
    }
    if (previous === "_private" || previous === "_abstract" || previous === "_iter" || previous.startsWith("_private ") || previous.startsWith("_iter ") || previous.startsWith("_abstract ")) {
      line -= 1;
      continue;
    }
    break;
  }
  return line;
}

function sliceLines(lines: string[], startLine: number, endLine: number): string {
  return lines.slice(startLine - 1, endLine).join("\n");
}

function findStatementBounds(lines: string[], line: number): { startLine: number; endLine: number } {
  let startLine = line;
  while (startLine > 1) {
    const previous = lines[startLine - 2] ?? "";
    if (previous.includes("$") || previous.trim().length === 0) {
      break;
    }
    startLine -= 1;
  }
  let endLine = line;
  while (endLine < lines.length) {
    if ((lines[endLine - 1] ?? "").includes("$")) {
      break;
    }
    endLine += 1;
  }
  return { startLine, endLine };
}

/**
 * Detect the Magik chunk that Emacs-style "transmit current method" should send:
 * enclosing `_method`, `_proc`, `_block`, exemplar definition, or `$` statement.
 */
export function detectTransmitChunk(source: string, cursorLine: number, selectionText?: string): TransmitChunk {
  if (selectionText && selectionText.trim().length > 0) {
    return {
      kind: "region",
      startLine: cursorLine,
      endLine: cursorLine,
      text: ensureDollar(selectionText),
    };
  }

  const lines = linesOf(source);
  const parsed = parseMagik(source);
  const line = Math.min(Math.max(cursorLine, 1), Math.max(lines.length, 1));

  const enclosing = parsed.definitions
    .filter((definition) => (definition.kind === "method" || definition.kind === "proc") && line >= definition.range.startLine && line <= definition.range.endLine)
    .sort((a, b) => a.range.endLine - a.range.startLine - (b.range.endLine - b.range.startLine))[0];

  if (enclosing) {
    const startLine = expandPragmaAndDocs(lines, enclosing.range.startLine);
    return {
      kind: enclosing.kind === "proc" ? "proc" : "method",
      startLine,
      endLine: enclosing.range.endLine,
      text: ensureDollar(sliceLines(lines, startLine, enclosing.range.endLine)),
    };
  }

  const exemplar = parsed.definitions.find(
    (definition) =>
      (definition.kind === "exemplar" || definition.kind === "mixin" || definition.kind === "enumeration" || definition.kind === "shared" || definition.kind === "slotAccess") &&
      line >= definition.range.startLine &&
      line <= definition.range.endLine,
  );
  if (exemplar) {
    const startLine = expandPragmaAndDocs(lines, exemplar.range.startLine);
    let endLine = exemplar.range.endLine;
    while (endLine < lines.length && !(lines[endLine - 1] ?? "").includes("$")) {
      endLine += 1;
    }
    return {
      kind: "exemplar",
      startLine,
      endLine,
      text: ensureDollar(sliceLines(lines, startLine, endLine)),
    };
  }

  const block = parsed.blocks
    .filter((span) => span.opener === "_block" && line >= span.startLine && line <= span.endLine)
    .sort((a, b) => a.endLine - a.startLine - (b.endLine - b.startLine))[0];
  if (block) {
    return {
      kind: "block",
      startLine: block.startLine,
      endLine: block.endLine,
      text: ensureDollar(sliceLines(lines, block.startLine, block.endLine)),
    };
  }

  const globalDef = parsed.definitions.find((definition) => definition.kind === "global" && definition.range.startLine === line);
  if (globalDef) {
    const bounds = findStatementBounds(lines, line);
    return {
      kind: "global",
      startLine: bounds.startLine,
      endLine: bounds.endLine,
      text: ensureDollar(sliceLines(lines, bounds.startLine, bounds.endLine)),
    };
  }

  const bounds = findStatementBounds(lines, line);
  return {
    kind: "statement",
    startLine: bounds.startLine,
    endLine: bounds.endLine,
    text: ensureDollar(sliceLines(lines, bounds.startLine, bounds.endLine)),
  };
}

export function methodRanges(source: string): Array<{ startLine: number; endLine: number; name: string }> {
  return parseMagik(source)
    .definitions.filter((definition) => definition.kind === "method")
    .map((definition) => ({
      startLine: definition.range.startLine,
      endLine: definition.range.endLine,
      name: definition.owner ? `${definition.owner}.${definition.name}` : definition.name,
    }));
}
