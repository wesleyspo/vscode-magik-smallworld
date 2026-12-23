import { execFile } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";

export type CodeGraphyMode = "auto" | "on" | "off";

export interface CodeGraphyOptions {
  enabled: CodeGraphyMode;
  cliPath: string;
  graphFile?: string;
  workspaceRoots: string[];
}

export interface CodeGraphyNode {
  id: string;
  name: string;
  owner?: string;
  kind?: string;
  filePath?: string;
  line?: number;
  language?: string;
}

export interface CodeGraphyEdge {
  from: string;
  to: string;
  kind: string;
  filePath?: string;
  line?: number;
}

export interface CodeGraphyGraph {
  nodes: CodeGraphyNode[];
  edges: CodeGraphyEdge[];
  source: string;
}

export interface CodeGraphyLoadResult {
  available: boolean;
  graph?: CodeGraphyGraph;
  reason?: string;
}

const CALL_EDGE_KINDS = new Set(["call", "calls", "magik:call"]);
const INHERIT_EDGE_KINDS = new Set(["inherit", "inherits", "inheritance", "magik:inherit"]);
const DEFINE_EDGE_KINDS = new Set(["magik:defines_method", "defines_method", "defines"]);
const MODULE_EDGE_KINDS = new Set(["magik:requires_module", "requires_module", "requires"]);

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined;
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function asNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function splitOwnerName(id: string, fallbackName?: string): { owner?: string; name: string } {
  const cleaned = id.replace(/\(.*\)$/, "");
  const parts = cleaned.split(/[.#:]/).filter(Boolean);
  if (parts.length >= 2) {
    return { owner: parts[parts.length - 2], name: fallbackName ?? parts[parts.length - 1] ?? cleaned };
  }
  return { name: fallbackName ?? cleaned };
}

function normalizeNode(raw: unknown, fallbackId?: string): CodeGraphyNode | undefined {
  const record = asRecord(raw);
  if (!record && !fallbackId) {
    return undefined;
  }
  const id = asString(record?.id) ?? fallbackId ?? asString(record?.name);
  if (!id) {
    return undefined;
  }
  const name = asString(record?.name) ?? asString(record?.label) ?? splitOwnerName(id).name;
  const owner = asString(record?.owner) ?? asString(record?.containingType) ?? splitOwnerName(id, name).owner;
  return {
    id,
    name,
    owner,
    kind: asString(record?.kind) ?? asString(record?.type),
    filePath: asString(record?.filePath) ?? asString(record?.file) ?? asString(record?.path),
    line: asNumber(record?.line) ?? asNumber(record?.startLine),
    language: asString(record?.language),
  };
}

function normalizeEdge(raw: unknown): CodeGraphyEdge | undefined {
  const record = asRecord(raw);
  if (!record) {
    return undefined;
  }
  const from = asString(record.from) ?? asString(record.fromId) ?? asString(record.source) ?? asString(record.caller);
  const to = asString(record.to) ?? asString(record.toId) ?? asString(record.target) ?? asString(record.callee);
  const kind = asString(record.kind) ?? asString(record.type) ?? asString(record.edgeType) ?? "call";
  if (!from || !to) {
    return undefined;
  }
  return {
    from,
    to,
    kind,
    filePath: asString(record.filePath) ?? asString(record.file),
    line: asNumber(record.line) ?? asNumber(record.startLine),
  };
}

function collectNodes(value: unknown): CodeGraphyNode[] {
  if (Array.isArray(value)) {
    return value.map((item) => normalizeNode(item)).filter((item): item is CodeGraphyNode => Boolean(item));
  }
  const record = asRecord(value);
  if (!record) {
    return [];
  }
  return Object.entries(record)
    .map(([id, node]) => normalizeNode(node, id))
    .filter((item): item is CodeGraphyNode => Boolean(item));
}

function collectEdges(value: unknown): CodeGraphyEdge[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.map((item) => normalizeEdge(item)).filter((item): item is CodeGraphyEdge => Boolean(item));
}

/**
 * Accept CodeGraphy / CodeGraph JSON envelopes: `{nodes, edges}`, `{graph:{...}}`,
 * `{data:{...}}`, or project maps keyed by id.
 */
export function parseCodeGraphyJson(raw: unknown, source = "json"): CodeGraphyGraph {
  const root = asRecord(raw) ?? {};
  const nested = asRecord(root.graph) ?? asRecord(root.data) ?? root;
  const nodes = collectNodes(nested.nodes ?? root.nodes);
  const edges = collectEdges(nested.edges ?? root.edges);
  if (nodes.length === 0 && Array.isArray(raw)) {
    return { nodes: [], edges: collectEdges(raw), source };
  }
  return { nodes, edges, source };
}

export function isCallEdge(kind: string): boolean {
  return CALL_EDGE_KINDS.has(kind.toLowerCase());
}

export function isInheritEdge(kind: string): boolean {
  return INHERIT_EDGE_KINDS.has(kind.toLowerCase());
}

export function isDefinesMethodEdge(kind: string): boolean {
  return DEFINE_EDGE_KINDS.has(kind.toLowerCase());
}

export function isRequiresModuleEdge(kind: string): boolean {
  return MODULE_EDGE_KINDS.has(kind.toLowerCase());
}

function directoryExists(dir: string): boolean {
  try {
    return fs.existsSync(dir) && fs.statSync(dir).isDirectory();
  } catch {
    return false;
  }
}

export function findCodeGraphyMarkers(roots: string[]): string[] {
  const found: string[] = [];
  for (const root of roots) {
    for (const name of [".codegraphy", ".codegraph"]) {
      const candidate = path.join(root, name);
      if (directoryExists(candidate)) {
        found.push(candidate);
      }
    }
  }
  return found;
}

export function shouldUseCodeGraphy(options: CodeGraphyOptions): boolean {
  if (options.enabled === "off") {
    return false;
  }
  if (options.enabled === "on") {
    return true;
  }
  if (options.graphFile && options.graphFile.trim().length > 0) {
    return true;
  }
  return findCodeGraphyMarkers(options.workspaceRoots).length > 0;
}

function readJsonFile(filePath: string): unknown {
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as unknown;
}

function jsonFilesIn(dir: string): string[] {
  if (!directoryExists(dir)) {
    return [];
  }
  const files: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isFile() && entry.name.toLowerCase().endsWith(".json")) {
      files.push(full);
    }
  }
  return files;
}

function mergeGraphs(graphs: CodeGraphyGraph[], source: string): CodeGraphyGraph {
  const nodes = new Map<string, CodeGraphyNode>();
  const edges: CodeGraphyEdge[] = [];
  for (const graph of graphs) {
    for (const node of graph.nodes) {
      nodes.set(node.id, node);
    }
    edges.push(...graph.edges);
  }
  return { nodes: [...nodes.values()], edges, source };
}

function loadGraphFiles(options: CodeGraphyOptions): CodeGraphyGraph | undefined {
  const files: string[] = [];
  if (options.graphFile && options.graphFile.trim()) {
    files.push(options.graphFile);
  }
  for (const marker of findCodeGraphyMarkers(options.workspaceRoots)) {
    files.push(...jsonFilesIn(marker));
    for (const name of ["graph.json", "export.json", "codegraphy.json"]) {
      const candidate = path.join(marker, name);
      if (fs.existsSync(candidate)) {
        files.push(candidate);
      }
    }
  }
  const unique = [...new Set(files.filter((file) => fs.existsSync(file)))];
  if (unique.length === 0) {
    return undefined;
  }
  const graphs = unique.map((file) => parseCodeGraphyJson(readJsonFile(file), file));
  return mergeGraphs(graphs, unique.join(","));
}

function runCli(cliPath: string, args: string[], timeoutMs = 2500): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(cliPath, args, { timeout: timeoutMs, maxBuffer: 8 * 1024 * 1024 }, (error, stdout) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(stdout);
    });
  });
}

async function loadFromCli(options: CodeGraphyOptions): Promise<CodeGraphyGraph | undefined> {
  const attempts = [
    ["export", "--json"],
    ["graph", "--json"],
    ["edges", "--json"],
  ];
  for (const args of attempts) {
    try {
      const stdout = await runCli(options.cliPath || "codegraphy", args);
      const parsed = parseCodeGraphyJson(JSON.parse(stdout) as unknown, `${options.cliPath} ${args.join(" ")}`);
      if (parsed.nodes.length > 0 || parsed.edges.length > 0) {
        return parsed;
      }
    } catch {
      // Try the next CLI shape; the native indexer remains the fallback.
    }
  }
  return undefined;
}

/**
 * Optionally load a CodeGraphy graph. Any failure returns `available: false`
 * so Call Hierarchy and Call Graph keep using the native workspace indexer.
 */
export async function loadCodeGraphyGraph(options: CodeGraphyOptions): Promise<CodeGraphyLoadResult> {
  if (!shouldUseCodeGraphy(options)) {
    return { available: false, reason: "disabled" };
  }
  try {
    const fromFiles = loadGraphFiles(options);
    if (fromFiles && (fromFiles.nodes.length > 0 || fromFiles.edges.length > 0)) {
      return { available: true, graph: fromFiles };
    }
    if (options.enabled === "on" || options.enabled === "auto") {
      const fromCli = await loadFromCli(options);
      if (fromCli) {
        return { available: true, graph: fromCli };
      }
    }
    return { available: false, reason: "no-graph" };
  } catch (error) {
    return { available: false, reason: error instanceof Error ? error.message : "codegraphy-error" };
  }
}

export function codeGraphyCallEdges(graph: CodeGraphyGraph | undefined): CodeGraphyEdge[] {
  return (graph?.edges ?? []).filter((edge) => isCallEdge(edge.kind) || edge.kind.includes("sql") || edge.kind.includes("oracle"));
}

export function findCodeGraphyNode(graph: CodeGraphyGraph | undefined, id: string): CodeGraphyNode | undefined {
  if (!graph) {
    return undefined;
  }
  const needle = id.toLowerCase();
  return graph.nodes.find((node) => node.id.toLowerCase() === needle || `${node.owner ?? ""}.${node.name}`.toLowerCase() === needle || node.name.toLowerCase() === needle);
}
