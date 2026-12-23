import { DEFINITION_HELPER_SET } from "./keywords";
import { tokenize, type Token } from "./lexer";

export type DefinitionKind =
  | "package"
  | "pragma"
  | "exemplar"
  | "mixin"
  | "enumeration"
  | "method"
  | "proc"
  | "shared"
  | "slotAccess"
  | "global"
  | "block";

export interface SourceRange {
  startLine: number;
  endLine: number;
  startColumn: number;
  endColumn: number;
}

export interface PragmaInfo {
  classifyLevel?: string;
  topics: string[];
  usage: string[];
  raw: string;
  line: number;
}

export interface MagikParameter {
  name: string;
  modifier?: "_optional" | "_gather" | "_scatter";
}

export interface MagikDefinition {
  kind: DefinitionKind;
  name: string;
  owner?: string;
  packageName?: string;
  parents: string[];
  slots: string[];
  parameters: MagikParameter[];
  pragma?: PragmaInfo;
  docs: string[];
  visibility?: "private" | "public" | "abstract" | "iter";
  range: SourceRange;
  filePath?: string;
}

export interface BlockSpan {
  opener: string;
  closer: string;
  startLine: number;
  endLine: number;
  closed: boolean;
}

export interface ParsedMagikFile {
  source: string;
  tokens: Token[];
  packageName?: string;
  definitions: MagikDefinition[];
  blocks: BlockSpan[];
  pragmas: PragmaInfo[];
}

const METHOD_PREFIXES = new Set(["_private", "_abstract", "_iter"]);

function lineOf(tokens: Token[], index: number): number {
  return tokens[index]?.line ?? 1;
}

function skipNewlines(tokens: Token[], index: number): number {
  let i = index;
  while (tokens[i] && (tokens[i]?.kind === "newline" || tokens[i]?.kind === "comment" || tokens[i]?.kind === "docComment")) {
    i += 1;
  }
  return i;
}

function parsePragma(tokens: Token[], index: number): { pragma: PragmaInfo; next: number } | undefined {
  const start = tokens[index];
  if (!start || start.value !== "_pragma") {
    return undefined;
  }
  let i = index + 1;
  i = skipNewlines(tokens, i);
  if (tokens[i]?.value !== "(") {
    return undefined;
  }
  let depth = 0;
  const parts: string[] = [];
  const startLine = start.line;
  for (; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (!token || token.kind === "eof") {
      break;
    }
    if (token.value === "(") {
      depth += 1;
    } else if (token.value === ")") {
      depth -= 1;
    }
    if (token.kind !== "newline") {
      parts.push(token.value);
    }
    if (depth === 0 && token.value === ")") {
      i += 1;
      break;
    }
  }
  const raw = parts.join(" ");
  const classify = /classify_level\s*=\s*([A-Za-z_]+)/.exec(raw)?.[1];
  const topics = extractBraceList(raw, "topic");
  const usage = extractBraceList(raw, "usage");
  return {
    pragma: { classifyLevel: classify, topics, usage, raw, line: startLine },
    next: i,
  };
}

function extractBraceList(raw: string, key: string): string[] {
  const match = new RegExp(`${key}\\s*=\\s*\\{([^}]*)\\}`).exec(raw);
  if (!match?.[1]) {
    return [];
  }
  return match[1]
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseSymbolName(token: Token | undefined): string | undefined {
  if (!token) {
    return undefined;
  }
  if (token.kind === "symbol") {
    return token.value.replace(/^:/, "").replace(/^\|/, "").replace(/\|$/, "");
  }
  if (token.kind === "identifier") {
    return token.value;
  }
  return undefined;
}

function parseCallArgs(tokens: Token[], openIndex: number): { args: Token[][]; next: number } {
  const args: Token[][] = [];
  let current: Token[] = [];
  let depth = 0;
  let i = openIndex;
  for (; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (!token || token.kind === "eof") {
      break;
    }
    if (token.value === "(" || token.value === "{" || token.value === "[") {
      depth += 1;
      if (depth > 1) {
        current.push(token);
      }
      continue;
    }
    if (token.value === ")" || token.value === "}" || token.value === "]") {
      depth -= 1;
      if (depth === 0) {
        if (current.length > 0) {
          args.push(current);
        }
        i += 1;
        break;
      }
      current.push(token);
      continue;
    }
    if (depth === 1 && token.value === ",") {
      args.push(current);
      current = [];
      continue;
    }
    if (token.kind !== "newline" && token.kind !== "comment" && token.kind !== "docComment") {
      current.push(token);
    }
  }
  return { args, next: i };
}

function symbolsFromTokens(tokens: Token[]): string[] {
  return tokens.map(parseSymbolName).filter((name): name is string => Boolean(name));
}

function parseParameters(tokens: Token[], openIndex: number): { parameters: MagikParameter[]; next: number } {
  const { args, next } = parseCallArgs(tokens, openIndex);
  const parameters: MagikParameter[] = [];
  for (const arg of args) {
    let modifier: MagikParameter["modifier"];
    const names: string[] = [];
    for (const token of arg) {
      if (token.value === "_optional" || token.value === "_gather" || token.value === "_scatter") {
        modifier = token.value;
      } else if (token.kind === "identifier") {
        names.push(token.value);
      }
    }
    for (const name of names) {
      parameters.push(modifier ? { name, modifier } : { name });
    }
  }
  return { parameters, next };
}

function findBlockEnd(tokens: Token[], startIndex: number, closer: string): number {
  const opener = tokens[startIndex]?.value ?? "";
  let depth = 0;
  for (let i = startIndex; i < tokens.length; i += 1) {
    const value = tokens[i]?.value;
    if (value === opener) {
      depth += 1;
    } else if (value === closer) {
      depth -= 1;
      if (depth === 0) {
        return i;
      }
    }
  }
  return tokens.length - 1;
}

function rangeFrom(tokens: Token[], startIndex: number, endIndex: number): SourceRange {
  const start = tokens[startIndex] ?? tokens[0];
  const end = tokens[endIndex] ?? start;
  return {
    startLine: start?.line ?? 1,
    endLine: end?.line ?? start?.line ?? 1,
    startColumn: start?.column ?? 1,
    endColumn: (end?.column ?? 1) + (end?.value.length ?? 0),
  };
}

/**
 * Parse Magik source into packages, pragmas, exemplars, methods, and block spans.
 * The parser is intentionally resilient: incomplete files still yield partial indexes.
 */
export function parseMagik(source: string, filePath?: string): ParsedMagikFile {
  const tokens = tokenize(source);
  const definitions: MagikDefinition[] = [];
  const blocks: BlockSpan[] = [];
  const pragmas: PragmaInfo[] = [];
  let packageName: string | undefined;
  let pendingPragma: PragmaInfo | undefined;
  let pendingDocs: string[] = [];

  const attachFile = (definition: MagikDefinition): MagikDefinition => {
    if (filePath) {
      definition.filePath = filePath;
    }
    if (packageName) {
      definition.packageName = packageName;
    }
    return definition;
  };

  let i = 0;
  while (i < tokens.length) {
    const token = tokens[i];
    if (!token || token.kind === "eof") {
      break;
    }

    if (token.kind === "docComment") {
      pendingDocs.push(token.value.replace(/^##\s?/, ""));
      i += 1;
      continue;
    }

    if (token.kind === "newline" || token.kind === "comment") {
      i += 1;
      continue;
    }

    if (token.value === "_package") {
      const nameToken = tokens[skipNewlines(tokens, i + 1)];
      packageName = nameToken?.value;
      definitions.push(
        attachFile({
          kind: "package",
          name: packageName ?? "",
          parents: [],
          slots: [],
          parameters: [],
          docs: pendingDocs,
          range: rangeFrom(tokens, i, skipNewlines(tokens, i + 1)),
        }),
      );
      pendingDocs = [];
      i += 2;
      continue;
    }

    if (token.value === "_pragma") {
      const parsed = parsePragma(tokens, i);
      if (parsed) {
        pragmas.push(parsed.pragma);
        pendingPragma = parsed.pragma;
        definitions.push(
          attachFile({
            kind: "pragma",
            name: parsed.pragma.classifyLevel ?? "pragma",
            parents: [],
            slots: [],
            parameters: [],
            pragma: parsed.pragma,
            docs: pendingDocs,
            range: { startLine: parsed.pragma.line, endLine: parsed.pragma.line, startColumn: 1, endColumn: 1 },
          }),
        );
        i = parsed.next;
        continue;
      }
    }

    if (token.value === "_global" || token.value === "_dynamic" || token.value === "_constant") {
      const nameToken = tokens[skipNewlines(tokens, i + 1)];
      if (nameToken && (nameToken.kind === "identifier" || nameToken.kind === "symbol")) {
        definitions.push(
          attachFile({
            kind: "global",
            name: nameToken.value,
            parents: [],
            slots: [],
            parameters: [],
            docs: pendingDocs,
            pragma: pendingPragma,
            range: rangeFrom(tokens, i, skipNewlines(tokens, i + 1)),
          }),
        );
      }
      pendingDocs = [];
      pendingPragma = undefined;
      i += 1;
      continue;
    }

    let visibility: MagikDefinition["visibility"];
    let methodIndex = i;
    while (tokens[methodIndex] && METHOD_PREFIXES.has(tokens[methodIndex]?.value ?? "")) {
      const prefix = tokens[methodIndex]?.value;
      if (prefix === "_private") {
        visibility = "private";
      } else if (prefix === "_abstract") {
        visibility = "abstract";
      } else if (prefix === "_iter") {
        visibility = "iter";
      }
      methodIndex = skipNewlines(tokens, methodIndex + 1);
    }

    if (tokens[methodIndex]?.value === "_method") {
      const nameIndex = skipNewlines(tokens, methodIndex + 1);
      const ownerToken = tokens[nameIndex];
      let methodName = ownerToken?.value ?? "";
      let owner: string | undefined;
      let cursor = nameIndex + 1;
      if (tokens[cursor]?.value === ".") {
        owner = ownerToken?.value;
        methodName = tokens[cursor + 1]?.value ?? "";
        cursor += 2;
      }
      cursor = skipNewlines(tokens, cursor);
      let parameters: MagikParameter[] = [];
      if (tokens[cursor]?.value === "(") {
        const parsedParams = parseParameters(tokens, cursor);
        parameters = parsedParams.parameters;
        cursor = parsedParams.next;
      }
      const endIndex = findBlockEnd(tokens, methodIndex, "_endmethod");
      const closed = tokens[endIndex]?.value === "_endmethod";
      blocks.push({
        opener: "_method",
        closer: "_endmethod",
        startLine: lineOf(tokens, methodIndex),
        endLine: lineOf(tokens, endIndex),
        closed,
      });
      definitions.push(
        attachFile({
          kind: "method",
          name: methodName,
          owner,
          parents: [],
          slots: [],
          parameters,
          pragma: pendingPragma,
          docs: pendingDocs,
          visibility,
          range: rangeFrom(tokens, i, endIndex),
        }),
      );
      pendingDocs = [];
      pendingPragma = undefined;
      i = endIndex + 1;
      continue;
    }

    if (token.value === "_proc") {
      const endIndex = findBlockEnd(tokens, i, "_endproc");
      const nameToken = tokens[skipNewlines(tokens, i + 1)];
      const procName = nameToken?.value === "@" ? tokens[skipNewlines(tokens, i + 2)]?.value ?? "proc" : nameToken?.value ?? "proc";
      blocks.push({
        opener: "_proc",
        closer: "_endproc",
        startLine: token.line,
        endLine: lineOf(tokens, endIndex),
        closed: tokens[endIndex]?.value === "_endproc",
      });
      definitions.push(
        attachFile({
          kind: "proc",
          name: procName.replace(/^@/, ""),
          parents: [],
          slots: [],
          parameters: [],
          docs: pendingDocs,
          pragma: pendingPragma,
          range: rangeFrom(tokens, i, endIndex),
        }),
      );
      pendingDocs = [];
      pendingPragma = undefined;
      i = endIndex + 1;
      continue;
    }

    const dottedHelper =
      token.kind === "identifier" && tokens[i + 1]?.value === "." && tokens[i + 2]?.kind === "identifier" && DEFINITION_HELPER_SET.has(tokens[i + 2]?.value ?? "")
        ? tokens[i + 2]?.value
        : undefined;
    const helperName = token.kind === "identifier" && DEFINITION_HELPER_SET.has(token.value) ? token.value : dottedHelper;
    const helperOwner = dottedHelper ? token.value : undefined;

    if (helperName) {
      const openIndex = skipNewlines(tokens, dottedHelper ? i + 3 : i + 1);
      if (tokens[openIndex]?.value === "(") {
        const { args, next } = parseCallArgs(tokens, openIndex);
        const helper = helperName;
        if (helper === "def_slotted_exemplar" || helper === "def_indexed_exemplar" || helper === "def_mixin" || helper === "def_enumeration" || helper === "def_package" || helper === "def_property") {
          const name = parseSymbolName(args[0]?.[0]) ?? "anonymous";
          const slots = helper === "def_mixin" || helper === "def_enumeration" ? [] : symbolsFromTokens(args[1] ?? []).filter((slot) => slot !== name);
          const parentArg = helper === "def_mixin" ? args[1] : args[2];
          const parents = symbolsFromTokens(parentArg ?? []);
          const kind: DefinitionKind = helper === "def_mixin" ? "mixin" : helper === "def_enumeration" ? "enumeration" : "exemplar";
          definitions.push(
            attachFile({
              kind,
              name,
              parents,
              slots,
              parameters: [],
              pragma: pendingPragma,
              docs: pendingDocs,
              range: rangeFrom(tokens, i, Math.max(i, next - 1)),
            }),
          );
        } else if (helper.startsWith("define_shared_")) {
          const owner = helperOwner ?? (args[0] ? parseSymbolName(args[0][0]) : undefined);
          const name = helperOwner ? parseSymbolName(args[0]?.[0]) ?? args[0]?.[0]?.value ?? "shared" : parseSymbolName(args[1]?.[0]) ?? args[1]?.[0]?.value ?? "shared";
          definitions.push(
            attachFile({
              kind: "shared",
              name,
              owner,
              parents: [],
              slots: [],
              parameters: [],
              pragma: pendingPragma,
              docs: pendingDocs,
              range: rangeFrom(tokens, i, Math.max(i, next - 1)),
            }),
          );
        } else if (helper.startsWith("define_slot_")) {
          const owner = helperOwner ?? (args[0] ? parseSymbolName(args[0][0]) : undefined);
          const slotNames = helperOwner ? symbolsFromTokens(args[0] ?? []) : symbolsFromTokens(args[1] ?? args[0] ?? []);
          for (const slot of slotNames.length > 0 ? slotNames : [parseSymbolName(args[1]?.[0]) ?? "slot"]) {
            definitions.push(
              attachFile({
                kind: "slotAccess",
                name: slot,
                owner,
                parents: [],
                slots: [slot],
                parameters: [],
                pragma: pendingPragma,
                docs: pendingDocs,
                range: rangeFrom(tokens, i, Math.max(i, next - 1)),
              }),
            );
          }
        }
        pendingDocs = [];
        pendingPragma = undefined;
        i = next;
        continue;
      }
    }

    if (token.value === "_block" || token.value === "_if" || token.value === "_loop" || token.value === "_try" || token.value === "_catch" || token.value === "_protect" || token.value === "_lock") {
      const closer =
        token.value === "_block"
          ? "_endblock"
          : token.value === "_if"
            ? "_endif"
            : token.value === "_loop"
              ? "_endloop"
              : token.value === "_try"
                ? "_endtry"
                : token.value === "_catch"
                  ? "_endcatch"
                  : token.value === "_protect"
                    ? "_endprotect"
                    : "_endlock";
      const endIndex = findBlockEnd(tokens, i, closer);
      blocks.push({
        opener: token.value,
        closer,
        startLine: token.line,
        endLine: lineOf(tokens, endIndex),
        closed: tokens[endIndex]?.value === closer,
      });
    }

    i += 1;
  }

  return { source, tokens, packageName, definitions, blocks, pragmas };
}

export function methodsOf(parsed: ParsedMagikFile): MagikDefinition[] {
  return parsed.definitions.filter((definition) => definition.kind === "method");
}

export function exemplarsOf(parsed: ParsedMagikFile): MagikDefinition[] {
  return parsed.definitions.filter((definition) => definition.kind === "exemplar" || definition.kind === "mixin" || definition.kind === "enumeration");
}
