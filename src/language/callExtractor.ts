import { DEFINITION_HELPER_SET, MAGIK_KEYWORD_SET } from "./keywords";
import { tokenize, type Token } from "./lexer";
import { parseMagik, type MagikDefinition, type SourceRange } from "./parser";

export type MagikCallKind = "self" | "super" | "clone" | "receiver" | "implicit" | "perform" | "assignment" | "global" | "chained";

export interface MagikCallSite {
  kind: MagikCallKind;
  name: string;
  receiver?: string;
  range: SourceRange;
}

export interface MagikCallable {
  kind: "method" | "proc" | "slotAccess" | "global" | "exemplar" | "mixin";
  name: string;
  owner?: string;
  range: SourceRange;
  filePath?: string;
}

export interface MagikExtractedCall extends MagikCallSite {
  caller: MagikCallable;
  filePath?: string;
}

const RECEIVER_KEYWORDS = new Set(["_self", "_super", "_clone"]);
const SKIP_GLOBAL_CALLS = new Set([
  ...DEFINITION_HELPER_SET,
  "perform",
  "message",
]);

function isNameToken(token: Token | undefined): boolean {
  return Boolean(token && (token.kind === "identifier" || token.kind === "keyword") && !token.value.startsWith("_end"));
}

function rangeOf(token: Token, endToken: Token = token): SourceRange {
  return {
    startLine: token.line,
    startColumn: token.column,
    endLine: endToken.line,
    endColumn: endToken.column + endToken.value.length,
  };
}

function callableFromDefinition(definition: MagikDefinition): MagikCallable | undefined {
  if (definition.kind === "method" || definition.kind === "proc" || definition.kind === "slotAccess" || definition.kind === "global") {
    return {
      kind: definition.kind,
      name: definition.name,
      owner: definition.owner,
      range: definition.range,
      filePath: definition.filePath,
    };
  }
  if (definition.kind === "exemplar" || definition.kind === "mixin") {
    return {
      kind: definition.kind,
      name: definition.name,
      range: definition.range,
      filePath: definition.filePath,
    };
  }
  return undefined;
}

function enclosingCallable(definitions: MagikDefinition[], line: number): MagikCallable | undefined {
  const hits = definitions
    .map(callableFromDefinition)
    .filter((item): item is MagikCallable => Boolean(item))
    .filter((item) => line >= item.range.startLine && line <= item.range.endLine)
    .sort((left, right) => right.range.startLine - left.range.startLine);
  return hits[0];
}

function skipCallArgs(tokens: Token[], openIndex: number): number {
  let depth = 0;
  for (let i = openIndex; i < tokens.length; i += 1) {
    const value = tokens[i]?.value;
    if (value === "(" || value === "{" || value === "[") {
      depth += 1;
    } else if (value === ")" || value === "}" || value === "]") {
      depth -= 1;
      if (depth === 0) {
        return i;
      }
    }
  }
  return tokens.length - 1;
}

function previousSignificant(tokens: Token[], index: number): Token | undefined {
  for (let i = index - 1; i >= 0; i -= 1) {
    const token = tokens[i];
    if (token && token.kind !== "newline" && token.kind !== "comment" && token.kind !== "docComment") {
      return token;
    }
  }
  return undefined;
}

function nextSignificantIndex(tokens: Token[], index: number): number {
  let i = index;
  while (tokens[i] && (tokens[i]?.kind === "newline" || tokens[i]?.kind === "comment" || tokens[i]?.kind === "docComment")) {
    i += 1;
  }
  return i;
}

function isDefinitionHeader(tokens: Token[], nameIndex: number): boolean {
  const prev = previousSignificant(tokens, nameIndex);
  if (prev?.value === "_method" || prev?.value === "_proc") {
    return true;
  }
  if (prev?.value === ".") {
    const owner = previousSignificant(tokens, tokens.lastIndexOf(prev));
    const beforeOwner = owner ? previousSignificant(tokens, tokens.lastIndexOf(owner)) : undefined;
    return beforeOwner?.value === "_method" || beforeOwner?.value === "_proc" || beforeOwner?.value === "_private" || beforeOwner?.value === "_abstract" || beforeOwner?.value === "_iter";
  }
  return false;
}

/**
 * Extract Magik call sites from source, skipping comments and strings via the lexer.
 * Supports `_self` / `_clone` / `_super` / receiver sends, implicit `.slot`,
 * `perform(:name)`, assignment setters (`obj.prop << val`), chained calls, and globals.
 */
export function extractCalls(source: string, options?: { startLine?: number; endLine?: number }): MagikCallSite[] {
  const tokens = tokenize(source).filter((token) => token.kind !== "eof" && token.kind !== "comment" && token.kind !== "docComment");
  const startLine = options?.startLine ?? 1;
  const endLine = options?.endLine ?? Number.MAX_SAFE_INTEGER;
  const calls: MagikCallSite[] = [];

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (!token || token.kind === "newline" || token.line < startLine || token.line > endLine) {
      continue;
    }

    const n1 = nextSignificantIndex(tokens, i + 1);
    const n2 = nextSignificantIndex(tokens, n1 + 1);
    const n3 = nextSignificantIndex(tokens, n2 + 1);
    const n4 = nextSignificantIndex(tokens, n3 + 1);

    if (token.value === "perform" && tokens[n1]?.value === "(" && tokens[n2]?.kind === "symbol") {
      const nameToken = tokens[n2];
      if (nameToken) {
        calls.push({
          kind: "perform",
          name: nameToken.value.replace(/^:/, "").replace(/^\|/, "").replace(/\|$/, ""),
          range: rangeOf(token, nameToken),
        });
      }
      i = n2;
      continue;
    }

    const receiverIsSelfLike = RECEIVER_KEYWORDS.has(token.value);
    const receiverIsIdent = token.kind === "identifier";
    if ((receiverIsSelfLike || receiverIsIdent) && tokens[n1]?.value === "." && isNameToken(tokens[n2])) {
      const nameToken = tokens[n2];
      if (!nameToken || isDefinitionHeader(tokens, n2)) {
        i = n2;
        continue;
      }
      if (nameToken.value === "perform" && tokens[n3]?.value === "(" && tokens[n4]?.kind === "symbol") {
        const performed = tokens[n4];
        if (performed) {
          calls.push({
            kind: "perform",
            name: performed.value.replace(/^:/, "").replace(/^\|/, "").replace(/\|$/, ""),
            receiver: token.value,
            range: rangeOf(token, performed),
          });
        }
        i = n4;
        continue;
      }
      const after = tokens[n3];
      const assignment = after?.value === "<<" || after?.value === "^<<";
      const kind: MagikCallKind = assignment
        ? "assignment"
        : token.value === "_self"
          ? "self"
          : token.value === "_super"
            ? "super"
            : token.value === "_clone"
              ? "clone"
              : "receiver";
      calls.push({
        kind,
        name: nameToken.value,
        receiver: token.value,
        range: rangeOf(nameToken),
      });
      i = n2;
      continue;
    }

    if (token.value === "." && isNameToken(tokens[n1])) {
      const nameToken = tokens[n1];
      if (!nameToken) {
        continue;
      }
      if (isDefinitionHeader(tokens, n1)) {
        i = n1;
        continue;
      }
      const after = tokens[n2];
      const assignment = after?.value === "<<" || after?.value === "^<<";
      const chained = tokens[i - 1]?.value === ")";
      calls.push({
        kind: assignment ? "assignment" : chained ? "chained" : "implicit",
        name: nameToken.value,
        receiver: chained ? undefined : "_self",
        range: rangeOf(nameToken),
      });
      i = n1;
      continue;
    }

    if (
      token.kind === "identifier" &&
      !MAGIK_KEYWORD_SET.has(token.value) &&
      !SKIP_GLOBAL_CALLS.has(token.value) &&
      tokens[n1]?.value === "(" &&
      previousSignificant(tokens, i)?.value !== "."
    ) {
      const close = skipCallArgs(tokens, n1);
      calls.push({
        kind: "global",
        name: token.value,
        range: rangeOf(token, tokens[close] ?? token),
      });
    }
  }

  const messageCalls = extractMessageKeys(source, startLine, endLine);
  return [...calls, ...messageCalls];
}

function extractMessageKeys(source: string, startLine: number, endLine: number): MagikCallSite[] {
  const tokens = tokenize(source).filter((token) => token.kind !== "eof" && token.kind !== "comment" && token.kind !== "docComment");
  const calls: MagikCallSite[] = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (!token || token.kind === "newline" || token.line < startLine || token.line > endLine) {
      continue;
    }
    const n1 = nextSignificantIndex(tokens, i + 1);
    const n2 = nextSignificantIndex(tokens, n1 + 1);
    const isMessage = token.value === "message" && tokens[n1]?.value === "(" && tokens[n2]?.kind === "symbol";
    const isHuman =
      token.value === "human_string" &&
      previousSignificant(tokens, i)?.value === "." &&
      tokens[n1]?.value === "(" &&
      tokens[n2]?.kind === "symbol";
    const keyToken = tokens[n2];
    if ((isMessage || isHuman) && keyToken) {
      calls.push({
        kind: isHuman ? "receiver" : "global",
        name: isHuman ? "human_string" : "message",
        receiver: isHuman ? previousSignificant(tokens, i - 1)?.value : undefined,
        range: rangeOf(keyToken),
      });
    }
  }
  return calls;
}

/**
 * Extract every call in a Magik file and attach the enclosing method, proc, or slot accessor.
 */
export function extractFileCalls(source: string, filePath?: string): MagikExtractedCall[] {
  const parsed = parseMagik(source, filePath);
  const extracted: MagikExtractedCall[] = [];
  const bodies = parsed.definitions.filter((definition) => definition.kind === "method" || definition.kind === "proc");

  if (bodies.length === 0) {
    const fallback: MagikCallable = {
      kind: "proc",
      name: filePath ? filePath.replace(/^.*[\\/]/, "") : "<file>",
      range: { startLine: 1, endLine: source.split(/\r?\n/).length, startColumn: 1, endColumn: 1 },
      filePath,
    };
    for (const call of extractCalls(source)) {
      extracted.push({ ...call, caller: fallback, filePath });
    }
    return extracted;
  }

  for (const definition of bodies) {
    const caller = callableFromDefinition(definition);
    if (!caller) {
      continue;
    }
    const bodyStart = Math.min(definition.range.startLine + 1, definition.range.endLine);
    for (const call of extractCalls(source, { startLine: bodyStart, endLine: definition.range.endLine })) {
      extracted.push({ ...call, caller, filePath });
    }
  }

  for (const call of extractCalls(source)) {
    if (bodies.some((definition) => call.range.startLine >= definition.range.startLine && call.range.startLine <= definition.range.endLine)) {
      continue;
    }
    const caller = enclosingCallable(parsed.definitions, call.range.startLine) ?? {
      kind: "proc" as const,
      name: filePath ? filePath.replace(/^.*[\\/]/, "") : "<file>",
      range: { startLine: call.range.startLine, endLine: call.range.startLine, startColumn: 1, endColumn: 1 },
      filePath,
    };
    extracted.push({ ...call, caller, filePath });
  }

  return extracted;
}

export function callableId(owner: string | undefined, name: string): string {
  return owner ? `${owner}.${name}` : name;
}

export function findCallAt(source: string, line: number, column: number): MagikCallSite | undefined {
  return extractCalls(source).find(
    (call) =>
      call.range.startLine === line &&
      column >= call.range.startColumn &&
      column <= Math.max(call.range.endColumn, call.range.startColumn + call.name.length),
  );
}

export function messageKeyAt(source: string, line: number, column: number): { key: string; range: SourceRange } | undefined {
  const tokens = tokenize(source).filter((token) => token.kind !== "eof" && token.kind !== "comment" && token.kind !== "docComment");
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (!token || token.line !== line) {
      continue;
    }
    const n1 = nextSignificantIndex(tokens, i + 1);
    const n2 = nextSignificantIndex(tokens, n1 + 1);
    const prev = previousSignificant(tokens, i);
    const prev2 = prev ? previousSignificant(tokens, tokens.indexOf(prev)) : undefined;
    const keyToken =
      token.value === "message" && tokens[n1]?.value === "(" && tokens[n2]?.kind === "symbol"
        ? tokens[n2]
        : token.value === "human_string" && tokens[n1]?.value === "(" && tokens[n2]?.kind === "symbol"
          ? tokens[n2]
          : token.kind === "symbol" && prev?.value === "(" && (prev2?.value === "message" || prev2?.value === "human_string")
            ? token
            : undefined;
    if (!keyToken) {
      continue;
    }
    const start = keyToken.column;
    const end = keyToken.column + keyToken.value.length;
    if (column >= start && column <= end + 1) {
      return {
        key: keyToken.value.replace(/^:/, "").replace(/^\|/, "").replace(/\|$/, ""),
        range: rangeOf(keyToken),
      };
    }
  }
  return undefined;
}
