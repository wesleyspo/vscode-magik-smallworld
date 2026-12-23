import { BLOCK_OPENERS } from "./keywords";
import { tokenize, type Token } from "./lexer";
import { parseMagik } from "./parser";

export type DiagnosticSeverity = "error" | "warning" | "information";

export interface MagikDiagnostic {
  message: string;
  severity: DiagnosticSeverity;
  startLine: number;
  startColumn: number;
  endLine: number;
  endColumn: number;
  code: string;
}

export interface DiagnosticOptions {
  missingDollar: boolean;
  missingPragma: boolean;
}

const DEFAULT_OPTIONS: DiagnosticOptions = {
  missingDollar: true,
  missingPragma: true,
};

const CLOSERS = new Map(Object.entries(BLOCK_OPENERS).map(([opener, closer]) => [closer, opener]));

function significant(tokens: Token[]): Token[] {
  return tokens.filter((token) => token.kind !== "comment" && token.kind !== "docComment" && token.kind !== "newline" && token.kind !== "eof");
}

/**
 * Structural diagnostics: unclosed blocks, missing `$`, and methods without `_pragma`.
 */
export function diagnoseMagik(source: string, options: DiagnosticOptions = DEFAULT_OPTIONS): MagikDiagnostic[] {
  const diagnostics: MagikDiagnostic[] = [];
  const tokens = tokenize(source);
  const stack: Token[] = [];

  for (const token of tokens) {
    if (token.kind !== "keyword") {
      continue;
    }
    if (BLOCK_OPENERS[token.value]) {
      stack.push(token);
      continue;
    }
    const expectedOpener = CLOSERS.get(token.value);
    if (!expectedOpener) {
      continue;
    }
    const last = stack[stack.length - 1];
    if (!last) {
      diagnostics.push({
        message: `Unexpected ${token.value} with no matching ${expectedOpener}.`,
        severity: "error",
        startLine: token.line,
        startColumn: token.column,
        endLine: token.line,
        endColumn: token.column + token.value.length,
        code: "unexpected-closer",
      });
      continue;
    }
    if (last.value !== expectedOpener) {
      diagnostics.push({
        message: `Expected ${BLOCK_OPENERS[last.value]} to close ${last.value}, found ${token.value}.`,
        severity: "error",
        startLine: token.line,
        startColumn: token.column,
        endLine: token.line,
        endColumn: token.column + token.value.length,
        code: "mismatched-block",
      });
    }
    stack.pop();
  }

  for (const opener of stack) {
    diagnostics.push({
      message: `Unclosed ${opener.value}; expected ${BLOCK_OPENERS[opener.value]}.`,
      severity: "error",
      startLine: opener.line,
      startColumn: opener.column,
      endLine: opener.line,
      endColumn: opener.column + opener.value.length,
      code: "unclosed-block",
    });
  }

  if (options.missingDollar) {
    diagnostics.push(...missingDollarDiagnostics(source, tokens));
  }

  if (options.missingPragma) {
    const parsed = parseMagik(source);
    for (const method of parsed.definitions.filter((definition) => definition.kind === "method")) {
      if (!method.pragma) {
        diagnostics.push({
          message: `Method ${method.owner ? `${method.owner}.` : ""}${method.name} is missing a preceding _pragma.`,
          severity: "warning",
          startLine: method.range.startLine,
          startColumn: method.range.startColumn,
          endLine: method.range.startLine,
          endColumn: method.range.startColumn + 8,
          code: "missing-pragma",
        });
      }
    }
  }

  return diagnostics;
}

function missingDollarDiagnostics(source: string, tokens: Token[]): MagikDiagnostic[] {
  const diagnostics: MagikDiagnostic[] = [];
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const parsed = parseMagik(source);
  const methodRanges = parsed.definitions
    .filter((definition) => definition.kind === "method" || definition.kind === "proc")
    .map((definition) => definition.range);

  const insideMethod = (line: number): boolean => methodRanges.some((range) => line >= range.startLine && line <= range.endLine);

  let chunkStart: number | undefined;
  let depth = 0;
  const sig = significant(tokens);

  const flush = (endToken: Token | undefined, hasDollar: boolean): void => {
    if (chunkStart === undefined || !endToken) {
      return;
    }
    if (!hasDollar && !insideMethod(chunkStart)) {
      const lineText = lines[endToken.line - 1] ?? "";
      diagnostics.push({
        message: "Top-level Magik statement is missing a $ terminator.",
        severity: "warning",
        startLine: endToken.line,
        startColumn: Math.max(1, lineText.length),
        endLine: endToken.line,
        endColumn: lineText.length + 1,
        code: "missing-dollar",
      });
    }
    chunkStart = undefined;
  };

  for (let i = 0; i < sig.length; i += 1) {
    const token = sig[i];
    if (!token) {
      continue;
    }
    if (chunkStart === undefined && token.kind !== "dollar") {
      chunkStart = token.line;
    }
    if (token.value === "(" || token.value === "{" || token.value === "[") {
      depth += 1;
    } else if (token.value === ")" || token.value === "}" || token.value === "]") {
      depth = Math.max(0, depth - 1);
    }
    if (token.kind === "dollar" && depth === 0) {
      flush(token, true);
    }
  }

  if (chunkStart !== undefined) {
    const last = sig[sig.length - 1];
    if (last && last.kind !== "dollar") {
      flush(last, false);
    }
  }

  return diagnostics;
}
