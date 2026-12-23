import * as fs from "node:fs";
import type { CodeGraphyGraph } from "../indexer/codegraphyBridge";
import { codeGraphyCallEdges, findCodeGraphyNode } from "../indexer/codegraphyBridge";
import type { IndexedCall, IndexedDefinition } from "../indexer/types";
import type { WorkspaceIndexer } from "../indexer/workspaceIndexer";
import { callableId, extractCalls, findCallAt, type MagikCallable } from "./callExtractor";
import { parseMagik, type SourceRange } from "./parser";

export interface CallHierarchyTarget {
  kind: MagikCallable["kind"] | "unknown";
  name: string;
  owner?: string;
  filePath: string;
  range: SourceRange;
  selectionRange: SourceRange;
  detail?: string;
}

export interface IncomingCallResult {
  from: CallHierarchyTarget;
  fromRanges: SourceRange[];
}

export interface OutgoingCallResult {
  to: CallHierarchyTarget;
  fromRanges: SourceRange[];
}

function targetFromDefinition(definition: IndexedDefinition): CallHierarchyTarget {
  return {
    kind: definition.kind === "method" || definition.kind === "proc" || definition.kind === "slotAccess" || definition.kind === "global" || definition.kind === "exemplar" || definition.kind === "mixin" ? definition.kind : "unknown",
    name: definition.name,
    owner: definition.owner,
    filePath: definition.filePath,
    range: definition.range,
    selectionRange: {
      startLine: definition.range.startLine,
      startColumn: definition.range.startColumn,
      endLine: definition.range.startLine,
      endColumn: definition.range.startColumn + (definition.owner ? definition.owner.length + 1 : 0) + definition.name.length,
    },
    detail: definition.owner ? `${definition.owner}.${definition.name}` : definition.name,
  };
}

function syntheticTarget(name: string, owner: string | undefined, filePath: string, range: SourceRange): CallHierarchyTarget {
  return {
    kind: owner ? "method" : "proc",
    name,
    owner,
    filePath,
    range,
    selectionRange: range,
    detail: callableId(owner, name),
  };
}

function wordAt(source: string, line: number, column: number): { name: string; owner?: string; startColumn: number; endColumn: number } | undefined {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const text = lines[line - 1] ?? "";
  const regex = /[A-Za-z_!][\w!?]*/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text))) {
    const start = match.index + 1;
    const end = start + match[0].length;
    if (column >= start && column <= end) {
      const prefix = text.slice(0, match.index);
      const ownerMatch = /([A-Za-z_!][\w!?]*|_self|_super|_clone)\.$/.exec(prefix);
      return { name: match[0], owner: ownerMatch?.[1], startColumn: start, endColumn: end };
    }
  }
  return undefined;
}

function enclosingDefinition(indexer: WorkspaceIndexer, filePath: string, line: number): IndexedDefinition | undefined {
  return indexer
    .getSnapshot()
    .definitions.filter((definition) => definition.filePath === filePath && line >= definition.range.startLine && line <= definition.range.endLine)
    .sort((left, right) => right.range.startLine - left.range.startLine)[0];
}

function resolveOwner(indexer: WorkspaceIndexer, receiver: string | undefined, enclosingOwner: string | undefined): string | undefined {
  if (!receiver || receiver === "_self" || receiver === "_clone") {
    return enclosingOwner;
  }
  if (receiver === "_super") {
    return enclosingOwner ? indexer.parentsOf(enclosingOwner)[0] : undefined;
  }
  const exemplar = indexer.getSnapshot().definitions.find((definition) => (definition.kind === "exemplar" || definition.kind === "mixin") && definition.name.toLowerCase() === receiver.toLowerCase());
  if (exemplar) {
    return exemplar.name;
  }
  return receiver;
}

function relatedOwners(indexer: WorkspaceIndexer, owner: string | undefined): Set<string> {
  const owners = new Set<string>();
  if (!owner) {
    return owners;
  }
  owners.add(owner.toLowerCase());
  for (const parent of indexer.parentsOf(owner)) {
    owners.add(parent.toLowerCase());
  }
  for (const child of indexer.descendantsOf(owner)) {
    owners.add(child.toLowerCase());
  }
  return owners;
}

function callMatchesTarget(call: IndexedCall, target: CallHierarchyTarget, indexer: WorkspaceIndexer): boolean {
  if (call.name.toLowerCase() !== target.name.toLowerCase()) {
    return false;
  }
  if (!target.owner) {
    return true;
  }
  const owners = relatedOwners(indexer, target.owner);
  if (call.kind === "self" || call.kind === "clone" || call.kind === "implicit" || call.kind === "assignment") {
    const callerOwner = call.callerOwner?.toLowerCase();
    return !callerOwner || owners.has(callerOwner);
  }
  if (call.kind === "super") {
    return true;
  }
  if (call.receiver && call.receiver !== "_self" && call.receiver !== "_super" && call.receiver !== "_clone") {
    const receiver = call.receiver.toLowerCase();
    if (owners.has(receiver) || receiver === target.owner.toLowerCase()) {
      return true;
    }
    const knownExemplar = indexer
      .getSnapshot()
      .definitions.some((definition) => (definition.kind === "exemplar" || definition.kind === "mixin") && definition.name.toLowerCase() === receiver);
    // Unknown receivers (locals, parameters) stay included because Magik dispatch is dynamic.
    return !knownExemplar;
  }
  return true;
}

function callerTarget(call: IndexedCall, indexer: WorkspaceIndexer): CallHierarchyTarget {
  const definition =
    indexer
      .getSnapshot()
      .definitions.find(
        (item) =>
          item.filePath === call.filePath &&
          item.name === call.callerName &&
          (item.owner ?? "") === (call.callerOwner ?? "") &&
          item.range.startLine === call.callerRange.startLine,
      ) ??
    indexer.getSnapshot().definitions.find((item) => item.filePath === call.filePath && item.name === call.callerName && (item.owner ?? "") === (call.callerOwner ?? ""));
  if (definition) {
    return targetFromDefinition(definition);
  }
  return syntheticTarget(call.callerName, call.callerOwner, call.filePath, call.callerRange);
}

function groupRanges<T extends { fromRanges: SourceRange[] }>(items: T[], keyOf: (item: T) => string): T[] {
  const grouped = new Map<string, T>();
  for (const item of items) {
    const key = keyOf(item);
    const existing = grouped.get(key);
    if (existing) {
      existing.fromRanges.push(...item.fromRanges);
    } else {
      grouped.set(key, { ...item, fromRanges: [...item.fromRanges] });
    }
  }
  return [...grouped.values()];
}

function mergeCodeGraphyIncoming(target: CallHierarchyTarget, graph: CodeGraphyGraph | undefined): IncomingCallResult[] {
  if (!graph) {
    return [];
  }
  const node = findCodeGraphyNode(graph, callableId(target.owner, target.name));
  const ids = new Set([callableId(target.owner, target.name).toLowerCase(), target.name.toLowerCase(), node?.id.toLowerCase()].filter(Boolean) as string[]);
  const results: IncomingCallResult[] = [];
  for (const edge of codeGraphyCallEdges(graph)) {
    if (!ids.has(edge.to.toLowerCase()) && !edge.to.toLowerCase().endsWith(`.${target.name.toLowerCase()}`)) {
      continue;
    }
    const fromNode = findCodeGraphyNode(graph, edge.from);
    const filePath = fromNode?.filePath ?? edge.filePath ?? target.filePath;
    const line = fromNode?.line ?? edge.line ?? 1;
    const range = { startLine: line, endLine: line, startColumn: 1, endColumn: 1 };
    results.push({
      from: syntheticTarget(fromNode?.name ?? edge.from, fromNode?.owner, filePath, range),
      fromRanges: [{ startLine: edge.line ?? line, endLine: edge.line ?? line, startColumn: 1, endColumn: 1 }],
    });
  }
  return results;
}

function mergeCodeGraphyOutgoing(target: CallHierarchyTarget, graph: CodeGraphyGraph | undefined): OutgoingCallResult[] {
  if (!graph) {
    return [];
  }
  const node = findCodeGraphyNode(graph, callableId(target.owner, target.name));
  const ids = new Set([callableId(target.owner, target.name).toLowerCase(), target.name.toLowerCase(), node?.id.toLowerCase()].filter(Boolean) as string[]);
  const results: OutgoingCallResult[] = [];
  for (const edge of codeGraphyCallEdges(graph)) {
    if (!ids.has(edge.from.toLowerCase()) && !edge.from.toLowerCase().endsWith(`.${target.name.toLowerCase()}`)) {
      continue;
    }
    const toNode = findCodeGraphyNode(graph, edge.to);
    const filePath = toNode?.filePath ?? edge.filePath ?? target.filePath;
    const line = toNode?.line ?? 1;
    const range = { startLine: line, endLine: line, startColumn: 1, endColumn: 1 };
    results.push({
      to: syntheticTarget(toNode?.name ?? edge.to, toNode?.owner, filePath, range),
      fromRanges: [{ startLine: edge.line ?? target.range.startLine, endLine: edge.line ?? target.range.startLine, startColumn: 1, endColumn: 1 }],
    });
  }
  return results;
}

/**
 * Resolve the callable at a cursor position: method/proc definition, exemplar,
 * slot accessor, or a call site such as `_self.foo()`, `obj.foo()`, `perform(:foo)`.
 */
export function prepareCallHierarchyTarget(
  indexer: WorkspaceIndexer,
  source: string,
  filePath: string,
  line: number,
  column: number,
): CallHierarchyTarget | undefined {
  const parsed = parseMagik(source, filePath);
  const definitionAtCursor = parsed.definitions.find(
    (definition) =>
      line === definition.range.startLine &&
      (definition.kind === "method" || definition.kind === "proc" || definition.kind === "exemplar" || definition.kind === "mixin" || definition.kind === "slotAccess" || definition.kind === "global"),
  );
  if (definitionAtCursor) {
    const indexed = indexer.getSnapshot().definitions.find(
      (item) => item.filePath === filePath && item.name === definitionAtCursor.name && item.range.startLine === definitionAtCursor.range.startLine,
    );
    return targetFromDefinition(
      indexed ?? {
        ...definitionAtCursor,
        filePath,
      },
    );
  }

  const call = findCallAt(source, line, column);
  const word = wordAt(source, line, column);
  const enclosing = enclosingDefinition(indexer, filePath, line) ?? parsed.definitions.find((definition) => line >= definition.range.startLine && line <= definition.range.endLine);
  const enclosingOwner = enclosing && "owner" in enclosing ? enclosing.owner : undefined;

  if (call) {
    const owner = resolveOwner(indexer, call.receiver ?? word?.owner, enclosingOwner);
    const resolved = indexer.resolveMethod(call.name, owner);
    if (resolved) {
      return targetFromDefinition(resolved);
    }
    return syntheticTarget(call.name, owner, filePath, call.range);
  }

  if (word) {
    if (word.owner === "_super" && enclosingOwner) {
      const parent = indexer.parentsOf(enclosingOwner)[0];
      const inherited = indexer.resolveMethod(word.name, parent);
      if (inherited) {
        return targetFromDefinition(inherited);
      }
    }
    const owner = resolveOwner(indexer, word.owner, enclosingOwner);
    const resolved =
      indexer.resolveMethod(word.name, owner) ??
      indexer.getSnapshot().definitions.find((definition) => definition.name.toLowerCase() === word.name.toLowerCase() && (definition.kind === "exemplar" || definition.kind === "mixin" || definition.kind === "proc" || definition.kind === "global"));
    if (resolved) {
      return targetFromDefinition(resolved);
    }
    if (enclosing && (enclosing.kind === "method" || enclosing.kind === "proc") && word.name === enclosing.name) {
      const indexed = indexer.getSnapshot().definitions.find((item) => item.filePath === filePath && item.range.startLine === enclosing.range.startLine);
      return indexed ? targetFromDefinition(indexed) : syntheticTarget(enclosing.name, enclosing.owner, filePath, enclosing.range);
    }
  }

  if (enclosing && (enclosing.kind === "method" || enclosing.kind === "proc")) {
    const indexed = indexer.getSnapshot().definitions.find((item) => item.filePath === filePath && item.range.startLine === enclosing.range.startLine);
    if (indexed) {
      return targetFromDefinition(indexed);
    }
  }
  return undefined;
}

export function collectIncomingCalls(indexer: WorkspaceIndexer, target: CallHierarchyTarget, graph?: CodeGraphyGraph): IncomingCallResult[] {
  const hits = indexer.getSnapshot().calls.filter((call) => callMatchesTarget(call, target, indexer));
  const native = groupRanges(
    hits.map((call) => ({
      from: callerTarget(call, indexer),
      fromRanges: [call.range],
    })),
    (item) => `${item.from.filePath}:${item.from.owner ?? ""}:${item.from.name}:${item.from.range.startLine}`,
  );
  const extra = mergeCodeGraphyIncoming(target, graph);
  return groupRanges([...native, ...extra], (item) => `${item.from.filePath}:${item.from.owner ?? ""}:${item.from.name}:${item.from.range.startLine}`);
}

export function collectOutgoingCalls(indexer: WorkspaceIndexer, target: CallHierarchyTarget, source?: string, graph?: CodeGraphyGraph): OutgoingCallResult[] {
  const bodySource = source ?? (target.filePath ? safeRead(target.filePath) : "");
  const calls = bodySource
    ? extractCalls(bodySource, { startLine: target.range.startLine, endLine: target.range.endLine })
    : indexer
        .getSnapshot()
        .calls.filter((call) => call.filePath === target.filePath && call.callerName === target.name && (call.callerOwner ?? "") === (target.owner ?? ""))
        .map((call) => ({ kind: call.kind, name: call.name, receiver: call.receiver, range: call.range }));

  const native: OutgoingCallResult[] = [];
  for (const call of calls) {
    if (call.name === "message" || call.name === "human_string") {
      continue;
    }
    const owner = resolveOwner(indexer, call.receiver, target.owner);
    const resolved = indexer.resolveMethod(call.name, call.kind === "global" ? undefined : owner);
    const to = resolved
      ? targetFromDefinition(resolved)
      : syntheticTarget(call.name, call.kind === "global" ? undefined : owner, target.filePath, call.range);
    native.push({ to, fromRanges: [call.range] });
  }

  const extra = mergeCodeGraphyOutgoing(target, graph);
  return groupRanges([...native, ...extra], (item) => `${item.to.filePath}:${item.to.owner ?? ""}:${item.to.name}`);
}

function safeRead(filePath: string): string {
  try {
    return fs.existsSync(filePath) ? fs.readFileSync(filePath, "utf8") : "";
  } catch {
    return "";
  }
}

export function listIndexedCallables(indexer: WorkspaceIndexer): CallHierarchyTarget[] {
  return indexer
    .getSnapshot()
    .definitions.filter((definition) => definition.kind === "method" || definition.kind === "proc" || definition.kind === "slotAccess")
    .map(targetFromDefinition);
}
