import { BLOCK_OPENERS } from "./keywords";
import { diagnoseMagik, type MagikDiagnostic } from "./diagnostics";

export interface MagikQuickFix {
  title: string;
  diagnosticCode: string;
  startLine: number;
  endLine: number;
  newText: string;
  kind: "insert" | "replace" | "append";
}

const DEFAULT_PRAGMA = "_pragma(classify_level=basic, topic={})";

/**
 * Build editor-ready quick fixes for Magik diagnostics.
 */
export function collectMagikQuickFixes(source: string, diagnostics: MagikDiagnostic[] = diagnoseMagik(source)): MagikQuickFix[] {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const fixes: MagikQuickFix[] = [];

  for (const diagnostic of diagnostics) {
    if (diagnostic.code === "missing-pragma") {
      const line = diagnostic.startLine;
      const current = lines[line - 1] ?? "";
      const indent = current.match(/^\s*/)?.[0] ?? "";
      fixes.push({
        title: "Insert _pragma before method",
        diagnosticCode: diagnostic.code,
        startLine: line,
        endLine: line,
        newText: `${indent}${DEFAULT_PRAGMA}\n${current}`,
        kind: "replace",
      });
    }

    if (diagnostic.code === "missing-dollar") {
      const line = diagnostic.startLine;
      const current = lines[line - 1] ?? "";
      if (!current.trim().endsWith("$")) {
        fixes.push({
          title: "Append missing $ terminator",
          diagnosticCode: diagnostic.code,
          startLine: line,
          endLine: line,
          newText: `${current.replace(/\s+$/, "")}$`,
          kind: "replace",
        });
      }
    }

    if (diagnostic.code === "unclosed-block") {
      const opener = /Unclosed (_[a-z]+)/.exec(diagnostic.message)?.[1];
      const closer = opener ? BLOCK_OPENERS[opener] : undefined;
      if (closer) {
        const lastLine = Math.max(lines.length, 1);
        const lastText = lines[lastLine - 1] ?? "";
        fixes.push({
          title: `Close unmatched ${closer}`,
          diagnosticCode: diagnostic.code,
          startLine: lastLine,
          endLine: lastLine,
          newText: `${lastText}${lastText.length > 0 && !lastText.endsWith("\n") ? "\n" : ""}${closer}`,
          kind: "replace",
        });
      }
    }
  }

  return fixes;
}

export function applyQuickFix(source: string, fix: MagikQuickFix): string {
  const newline = source.includes("\r\n") ? "\r\n" : "\n";
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const replacement = fix.newText.replace(/\r\n/g, "\n").split("\n");
  lines.splice(fix.startLine - 1, fix.endLine - fix.startLine + 1, ...replacement);
  return lines.join(newline);
}
