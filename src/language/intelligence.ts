import type { WorkspaceIndexer } from "../indexer/workspaceIndexer";
import type { IndexedDefinition } from "../indexer/types";
import { DEFINITION_HELPERS, MAGIK_KEYWORDS, PRAGMA_CLASSIFY_LEVELS } from "./keywords";
import {
  CORE_EXEMPLARS,
  CORE_GLOBALS,
  coreMethodsFor,
  coreParentsOf,
  findCoreGlobal,
  findCoreMethod,
  formatCoreSignature,
  type CoreMethod,
} from "./coreLibrary";
import { parseMagik } from "./parser";

export type CompletionKind = "keyword" | "helper" | "method" | "slot" | "class" | "pragma" | "global";

export interface MagikCompletion {
  label: string;
  kind: CompletionKind;
  detail?: string;
  documentation?: string;
  insertText?: string;
}

export interface MagikSignature {
  label: string;
  documentation: string;
  parameters: string[];
  activeParameter: number;
}

export interface MagikHoverInfo {
  title: string;
  signature?: string;
  receiver?: string;
  inheritance: string[];
  pragma?: string;
  origin?: string;
  docs: string[];
}

export interface ReceiverContext {
  receiver?: string;
  slotAccess: boolean;
  pragma: boolean;
  enclosingClass?: string;
}

const PRAGMA_USAGE = ["subclassable", "redefinable", "external", "internal"];

export function inferReceiverContext(source: string, line: number, column: number): ReceiverContext {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const current = lines[line - 1] ?? "";
  const prefix = current.slice(0, Math.max(0, column - 1));
  const parsed = parseMagik(source);
  const enclosing = parsed.definitions.find(
    (definition) => definition.kind === "method" && line >= definition.range.startLine && line <= definition.range.endLine,
  );
  const enclosingClass = enclosing?.owner;
  const pragma = /_pragma\s*\([^)]*$/.test(prefix) || /classify_level\s*=\s*\w*$/.test(prefix) || /usage\s*=\s*\{?[^}]*$/.test(prefix);

  if (/\.\s*[A-Za-z_!?]*$/.test(prefix) && !/[A-Za-z_!][\w!?]*\.\s*[A-Za-z_!?]*$/.test(prefix) && enclosingClass) {
    return { receiver: enclosingClass, slotAccess: true, pragma, enclosingClass };
  }

  const dotted = /([A-Za-z_!][\w!?]*|_self|_super)\.\s*[A-Za-z_!?]*$/.exec(prefix);
  if (!dotted) {
    return { slotAccess: false, pragma, enclosingClass };
  }

  const token = dotted[1] ?? "";
  if (token === "_self") {
    return { receiver: enclosingClass, slotAccess: false, pragma, enclosingClass };
  }
  if (token === "_super") {
    const parent = enclosingClass ? parentsOf(enclosingClass, undefined)[0] : undefined;
    return { receiver: parent, slotAccess: false, pragma, enclosingClass };
  }
  if (CORE_EXEMPLARS.some((exemplar) => exemplar.name === token)) {
    return { receiver: token, slotAccess: false, pragma, enclosingClass };
  }

  const assignment = new RegExp(`\\b${escapeRegExp(token)}\\s*<<\\s*([A-Za-z_!][\\w!?]*)\\.new\\b`);
  for (let i = line - 1; i >= 0; i -= 1) {
    const match = assignment.exec(lines[i] ?? "");
    if (match?.[1]) {
      return { receiver: match[1], slotAccess: false, pragma, enclosingClass };
    }
  }

  return { receiver: token, slotAccess: false, pragma, enclosingClass };
}

export function parentsOf(className: string, indexer?: WorkspaceIndexer): string[] {
  const workspace = indexer?.parentsOf(className) ?? [];
  const core = coreParentsOf(className);
  return [...new Set([...workspace, ...core])];
}

export function collectCompletions(source: string, line: number, column: number, indexer?: WorkspaceIndexer): MagikCompletion[] {
  const context = inferReceiverContext(source, line, column);
  const items: MagikCompletion[] = [];

  if (context.pragma) {
    for (const level of PRAGMA_CLASSIFY_LEVELS) {
      items.push({ label: level, kind: "pragma", detail: "classify_level", insertText: level });
    }
    for (const usage of PRAGMA_USAGE) {
      items.push({ label: usage, kind: "pragma", detail: "usage", insertText: usage });
    }
    items.push({ label: "classify_level=", kind: "pragma", insertText: "classify_level=" });
    items.push({ label: "topic={}", kind: "pragma", insertText: "topic={}" });
    items.push({ label: "usage={}", kind: "pragma", insertText: "usage={}" });
    return items;
  }

  if (context.slotAccess && context.receiver) {
    for (const slot of slotsOf(context.receiver, indexer)) {
      items.push({ label: slot, kind: "slot", detail: `${context.receiver} slot` });
    }
    return items;
  }

  if (context.receiver) {
    const seen = new Set<string>();
    for (const method of methodsFor(context.receiver, indexer)) {
      if (seen.has(method.label)) {
        continue;
      }
      seen.add(method.label);
      items.push(method);
    }
    for (const slot of slotsOf(context.receiver, indexer)) {
      items.push({ label: slot, kind: "slot", detail: `${context.receiver} slot` });
    }
    return items;
  }

  for (const keyword of MAGIK_KEYWORDS) {
    items.push({ label: keyword, kind: "keyword" });
  }
  for (const helper of DEFINITION_HELPERS) {
    items.push({ label: helper, kind: "helper" });
  }
  for (const exemplar of CORE_EXEMPLARS) {
    items.push({ label: exemplar.name, kind: "class", detail: "core exemplar", documentation: exemplar.docs.join("\n") });
  }
  for (const global of CORE_GLOBALS) {
    items.push({
      label: global.name,
      kind: "global",
      detail: `${global.name}(${global.parameters.map((parameter) => parameter.name).join(", ")})`,
      documentation: global.docs.join("\n"),
    });
  }
  for (const definition of indexer?.getSnapshot().definitions ?? []) {
    if (definition.kind === "exemplar" || definition.kind === "mixin") {
      items.push({ label: definition.name, kind: "class", detail: definition.moduleName });
    }
  }
  return items;
}

export function resolveSignature(source: string, line: number, column: number, indexer?: WorkspaceIndexer): MagikSignature | undefined {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const prefix = (lines[line - 1] ?? "").slice(0, Math.max(0, column - 1));
  const call = /([A-Za-z_!][\w!?]*|_self|_super)(?:\.([A-Za-z_!][\w!?]*))?\s*\(([^()]*)$/.exec(prefix);
  if (!call) {
    return undefined;
  }
  const receiverToken = call[1] ?? "";
  const methodName = call[2] ?? receiverToken;
  const args = call[3] ?? "";
  const activeParameter = args.length === 0 ? 0 : args.split(",").length - 1;
  const context = inferReceiverContext(`${source.slice(0, source.length)}\n${receiverToken}.`, line, receiverToken.length + 2);
  const owner = call[2] ? (receiverToken === "_self" || receiverToken === "_super" ? context.receiver : receiverToken) : undefined;

  const core = findCoreMethod(methodName, owner) ?? (!owner ? findCoreMethod(methodName) : undefined);
  if (core) {
    return {
      label: formatCoreSignature(core),
      documentation: `${core.docs.join("\n")}\nclassify_level=${core.classifyLevel ?? "basic"}`,
      parameters: core.parameters.map((parameter) => parameter.name),
      activeParameter,
    };
  }
  const global = !call[2] ? findCoreGlobal(methodName) : undefined;
  if (global) {
    return {
      label: `${global.name}(${global.parameters.map((parameter) => parameter.name).join(", ")})`,
      documentation: global.docs.join("\n"),
      parameters: global.parameters.map((parameter) => parameter.name),
      activeParameter,
    };
  }
  const hit = indexer?.findDefinitions(methodName, owner)[0];
  if (!hit) {
    return undefined;
  }
  return {
    label: `${hit.owner ? `${hit.owner}.` : ""}${hit.name}(${hit.parameters.map((parameter) => parameter.name).join(", ")})`,
    documentation: formatDefinitionDocs(hit, indexer),
    parameters: hit.parameters.map((parameter) => parameter.name),
    activeParameter,
  };
}

export function resolveHover(name: string, owner: string | undefined, indexer?: WorkspaceIndexer): MagikHoverInfo | undefined {
  const core = findCoreMethod(name, owner) ?? (!owner ? findCoreMethod(name) : undefined);
  if (core) {
    return {
      title: `${core.owner}.${core.name}`,
      signature: formatCoreSignature(core),
      receiver: core.owner,
      inheritance: [core.owner, ...coreParentsOf(core.owner)],
      pragma: `classify_level=${core.classifyLevel ?? "basic"}, topic={${(core.topics ?? []).join(", ")}}`,
      origin: "Smallworld core library",
      docs: core.docs,
    };
  }
  const global = findCoreGlobal(name);
  if (global) {
    return {
      title: global.name,
      signature: `${global.name}(${global.parameters.map((parameter) => parameter.name).join(", ")})`,
      inheritance: [],
      origin: "Smallworld core library",
      docs: global.docs,
    };
  }
  const hit = indexer?.findDefinitions(name, owner)[0];
  if (!hit) {
    return undefined;
  }
  const receiver = hit.owner ?? hit.name;
  return {
    title: hit.owner ? `${hit.owner}.${hit.name}` : hit.name,
    signature: `${hit.owner ? `${hit.owner}.` : ""}${hit.name}(${hit.parameters.map((parameter) => parameter.name).join(", ")})`,
    receiver,
    inheritance: [receiver, ...parentsOf(receiver, indexer)],
    pragma: hit.pragma?.raw,
    origin: [hit.moduleName, hit.productName, hit.packageName].filter(Boolean).join(" · "),
    docs: hit.docs,
  };
}

function methodsFor(receiver: string, indexer?: WorkspaceIndexer): MagikCompletion[] {
  const items: MagikCompletion[] = [];
  for (const method of coreMethodsFor(receiver, true)) {
    items.push(coreMethodCompletion(method));
  }
  const owners = new Set([receiver.toLowerCase(), ...parentsOf(receiver, indexer).map((parent) => parent.toLowerCase())]);
  for (const definition of indexer?.getSnapshot().definitions ?? []) {
    if (definition.kind === "method" && definition.owner && owners.has(definition.owner.toLowerCase())) {
      items.push({
        label: definition.name,
        kind: "method",
        detail: `${definition.owner}.${definition.name}(${definition.parameters.map((parameter) => parameter.name).join(", ")})`,
        documentation: formatDefinitionDocs(definition, indexer),
      });
    }
  }
  return items;
}

function slotsOf(receiver: string, indexer?: WorkspaceIndexer): string[] {
  const slots = new Set<string>();
  const exemplar = indexer?.getSnapshot().definitions.find((definition) => definition.kind === "exemplar" && definition.name === receiver);
  for (const slot of exemplar?.slots ?? []) {
    slots.add(slot);
  }
  for (const parent of parentsOf(receiver, indexer)) {
    const parentExemplar = indexer?.getSnapshot().definitions.find((definition) => definition.kind === "exemplar" && definition.name === parent);
    for (const slot of parentExemplar?.slots ?? []) {
      slots.add(slot);
    }
  }
  return [...slots];
}

function coreMethodCompletion(method: CoreMethod): MagikCompletion {
  return {
    label: method.name,
    kind: "method",
    detail: formatCoreSignature(method),
    documentation: `${method.docs.join("\n")}\nDefined on ${method.owner} · classify_level=${method.classifyLevel ?? "basic"}`,
  };
}

function formatDefinitionDocs(definition: IndexedDefinition, indexer?: WorkspaceIndexer): string {
  const lines = [
    definition.pragma?.raw ? `Pragma: ${definition.pragma.raw}` : undefined,
    definition.moduleName ? `Module: ${definition.moduleName}` : undefined,
    definition.productName ? `Product: ${definition.productName}` : undefined,
    definition.owner ? `Inheritance: ${[definition.owner, ...parentsOf(definition.owner, indexer)].join(" -> ")}` : undefined,
    ...definition.docs,
  ].filter((line): line is string => Boolean(line));
  return lines.join("\n");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
