import type { CodeGraphyGraph } from "./codegraphyBridge";
import { collectIncomingCalls, collectOutgoingCalls, listIndexedCallables, type CallHierarchyTarget } from "../language/callHierarchy";
import { callableId } from "../language/callExtractor";
import type { WorkspaceIndexer } from "./workspaceIndexer";

export type CallGraphDirection = "incoming" | "outgoing" | "both";

export interface CallGraphNode {
  id: string;
  name: string;
  owner?: string;
  label: string;
  filePath?: string;
  line?: number;
  depth: number;
  direction: "incoming" | "outgoing" | "root";
}

export interface CallGraphEdge {
  from: string;
  to: string;
  kind: "call" | "inherit" | "external";
}

export interface CallGraphResult {
  root: CallGraphNode;
  nodes: CallGraphNode[];
  edges: CallGraphEdge[];
  depth: number;
}

export interface CallPathResult {
  found: boolean;
  path: CallGraphNode[];
  edges: CallGraphEdge[];
}

export interface CallGraphOptions {
  depth?: number;
  direction?: CallGraphDirection;
  filter?: string;
  graph?: CodeGraphyGraph;
}

const MIN_DEPTH = 1;
const MAX_DEPTH = 6;
const DEFAULT_DEPTH = 3;

export function clampCallGraphDepth(depth: number | undefined): number {
  const value = depth ?? DEFAULT_DEPTH;
  return Math.min(MAX_DEPTH, Math.max(MIN_DEPTH, Math.floor(value)));
}

export function targetId(target: Pick<CallHierarchyTarget, "owner" | "name">): string {
  return callableId(target.owner, target.name);
}

function toNode(target: CallHierarchyTarget, depth: number, direction: CallGraphNode["direction"]): CallGraphNode {
  return {
    id: targetId(target),
    name: target.name,
    owner: target.owner,
    label: target.detail ?? targetId(target),
    filePath: target.filePath,
    line: target.range.startLine,
    depth,
    direction,
  };
}

function matchesFilter(node: CallGraphNode, filter?: string): boolean {
  if (!filter || !filter.trim()) {
    return true;
  }
  const needle = filter.trim().toLowerCase();
  return node.label.toLowerCase().includes(needle) || node.name.toLowerCase().includes(needle) || (node.owner ?? "").toLowerCase().includes(needle);
}

function findTarget(indexer: WorkspaceIndexer, id: string): CallHierarchyTarget | undefined {
  const needle = id.toLowerCase();
  return listIndexedCallables(indexer).find((item) => targetId(item).toLowerCase() === needle || item.name.toLowerCase() === needle);
}

/**
 * Cycle-safe multi-hop BFS over incoming callers and/or outgoing callees.
 */
export function buildCallGraph(indexer: WorkspaceIndexer, root: CallHierarchyTarget, options: CallGraphOptions = {}): CallGraphResult {
  const depth = clampCallGraphDepth(options.depth);
  const direction = options.direction ?? "both";
  const nodes = new Map<string, CallGraphNode>();
  const edges: CallGraphEdge[] = [];
  const rootNode = toNode(root, 0, "root");
  nodes.set(rootNode.id, rootNode);

  const visit = (start: CallHierarchyTarget, dir: "incoming" | "outgoing"): void => {
    const queue: Array<{ target: CallHierarchyTarget; depth: number }> = [{ target: start, depth: 0 }];
    const seen = new Set<string>([targetId(start)]);
    while (queue.length > 0) {
      const current = queue.shift();
      if (!current || current.depth >= depth) {
        continue;
      }
      const neighbors =
        dir === "incoming"
          ? collectIncomingCalls(indexer, current.target, options.graph).map((item) => item.from)
          : collectOutgoingCalls(indexer, current.target, undefined, options.graph).map((item) => item.to);
      for (const neighbor of neighbors) {
        const id = targetId(neighbor);
        const from = dir === "incoming" ? id : targetId(current.target);
        const to = dir === "incoming" ? targetId(current.target) : id;
        if (!edges.some((edge) => edge.from === from && edge.to === to)) {
          edges.push({ from, to, kind: "call" });
        }
        if (!nodes.has(id)) {
          nodes.set(id, toNode(neighbor, current.depth + 1, dir));
        }
        if (!seen.has(id)) {
          seen.add(id);
          queue.push({ target: neighbor, depth: current.depth + 1 });
        }
      }
    }
  };

  if (direction === "incoming" || direction === "both") {
    visit(root, "incoming");
  }
  if (direction === "outgoing" || direction === "both") {
    visit(root, "outgoing");
  }

  const filtered = [...nodes.values()].filter((node) => node.direction === "root" || matchesFilter(node, options.filter));
  const allowed = new Set(filtered.map((node) => node.id));
  return {
    root: rootNode,
    nodes: filtered,
    edges: edges.filter((edge) => allowed.has(edge.from) && allowed.has(edge.to)),
    depth,
  };
}

/**
 * Shortest call path between two indexed methods using BFS on outgoing edges.
 * Falls back to undirected search when a directed path is not found.
 */
export function findShortestCallPath(indexer: WorkspaceIndexer, fromId: string, toId: string, graph?: CodeGraphyGraph): CallPathResult {
  const start = findTarget(indexer, fromId);
  const goal = findTarget(indexer, toId);
  if (!start || !goal) {
    return { found: false, path: [], edges: [] };
  }
  const directed = bfsPath(indexer, start, goal, graph, true);
  if (directed.found) {
    return directed;
  }
  return bfsPath(indexer, start, goal, graph, false);
}

function bfsPath(
  indexer: WorkspaceIndexer,
  start: CallHierarchyTarget,
  goal: CallHierarchyTarget,
  graph: CodeGraphyGraph | undefined,
  directed: boolean,
): CallPathResult {
  const startId = targetId(start);
  const goalId = targetId(goal);
  const queue: string[] = [startId];
  const prev = new Map<string, { from: string; edge: CallGraphEdge }>();
  const seen = new Set<string>([startId]);
  const targets = new Map<string, CallHierarchyTarget>([[startId, start], [goalId, goal]]);

  const neighborsOf = (id: string): Array<{ id: string; target: CallHierarchyTarget; edge: CallGraphEdge }> => {
    const current = targets.get(id) ?? findTarget(indexer, id);
    if (!current) {
      return [];
    }
    const outgoing = collectOutgoingCalls(indexer, current, undefined, graph).map((item) => ({
      id: targetId(item.to),
      target: item.to,
      edge: { from: id, to: targetId(item.to), kind: "call" as const },
    }));
    if (directed) {
      return outgoing;
    }
    const incoming = collectIncomingCalls(indexer, current, graph).map((item) => ({
      id: targetId(item.from),
      target: item.from,
      edge: { from: targetId(item.from), to: id, kind: "call" as const },
    }));
    return [...outgoing, ...incoming];
  };

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) {
      break;
    }
    if (current === goalId) {
      break;
    }
    for (const neighbor of neighborsOf(current)) {
      targets.set(neighbor.id, neighbor.target);
      if (seen.has(neighbor.id)) {
        continue;
      }
      seen.add(neighbor.id);
      prev.set(neighbor.id, { from: current, edge: neighbor.edge });
      queue.push(neighbor.id);
    }
  }

  if (!seen.has(goalId)) {
    return { found: false, path: [], edges: [] };
  }

  const pathIds: string[] = [goalId];
  const edges: CallGraphEdge[] = [];
  let cursor = goalId;
  while (cursor !== startId) {
    const step = prev.get(cursor);
    if (!step) {
      return { found: false, path: [], edges: [] };
    }
    edges.unshift(step.edge);
    pathIds.unshift(step.from);
    cursor = step.from;
  }

  return {
    found: true,
    path: pathIds.map((id, index) => {
      const target = targets.get(id) ?? findTarget(indexer, id);
      return target ? toNode(target, index, index === 0 ? "root" : "outgoing") : { id, name: id, label: id, depth: index, direction: "outgoing" };
    }),
    edges,
  };
}

export function resolveCallableByLabel(indexer: WorkspaceIndexer, label: string): CallHierarchyTarget | undefined {
  return findTarget(indexer, label);
}
