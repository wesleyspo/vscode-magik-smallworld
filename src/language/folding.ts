import { BLOCK_OPENERS } from "./keywords";
import { parseMagik } from "./parser";
import { tokenize } from "./lexer";

export interface MagikFoldingRange {
  startLine: number;
  endLine: number;
  kind?: "comment" | "region";
}

export function collectFoldingRanges(source: string): MagikFoldingRange[] {
  const ranges: MagikFoldingRange[] = [];
  const parsed = parseMagik(source);
  for (const block of parsed.blocks) {
    if (block.endLine > block.startLine) {
      ranges.push({ startLine: block.startLine, endLine: block.endLine });
    }
  }
  for (const definition of parsed.definitions) {
    if ((definition.kind === "exemplar" || definition.kind === "mixin") && definition.range.endLine > definition.range.startLine) {
      ranges.push({ startLine: definition.range.startLine, endLine: definition.range.endLine });
    }
  }

  const lines = source.replace(/\r\n/g, "\n").split("\n");
  let commentStart: number | undefined;
  lines.forEach((line, index) => {
    const trimmed = line.trim();
    const isComment = trimmed.startsWith("#");
    if (isComment) {
      commentStart ??= index + 1;
    } else if (commentStart !== undefined) {
      if (index > commentStart) {
        ranges.push({ startLine: commentStart, endLine: index, kind: "comment" });
      }
      commentStart = undefined;
    }
  });
  if (commentStart !== undefined && lines.length > commentStart) {
    ranges.push({ startLine: commentStart, endLine: lines.length, kind: "comment" });
  }

  // Keep unused import from looking unused if parser misses a closer.
  void BLOCK_OPENERS;
  void tokenize;
  return ranges;
}
