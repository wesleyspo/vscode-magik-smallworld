import * as path from "node:path";
import { describe, expect, it } from "vitest";
import { buildCallGraph, clampCallGraphDepth, findShortestCallPath } from "../src/indexer/callGraph";
import { WorkspaceIndexer } from "../src/indexer/workspaceIndexer";

const root = path.join(__dirname, "fixtures/demo_product");

function indexed(): WorkspaceIndexer {
  const indexer = new WorkspaceIndexer();
  indexer.indexRoots({ roots: [root] });
  return indexer;
}

describe("Call Graph", () => {
  it("clamps depth between 1 and 6 with default 3", () => {
    expect(clampCallGraphDepth(undefined)).toBe(3);
    expect(clampCallGraphDepth(0)).toBe(1);
    expect(clampCallGraphDepth(99)).toBe(6);
  });

  it("walks incoming and outgoing hops without cycling forever", () => {
    const indexer = indexed();
    const display = indexer.resolveMethod("display", "employee")!;
    const graph = buildCallGraph(
      indexer,
      {
        kind: "method",
        name: "display",
        owner: "employee",
        filePath: display.filePath,
        range: display.range,
        selectionRange: display.range,
        detail: "employee.display",
      },
      { depth: 3, direction: "both" },
    );
    expect(graph.nodes.some((node) => node.id === "employee.display" && node.direction === "root")).toBe(true);
    expect(graph.nodes.some((node) => node.direction === "incoming")).toBe(true);
    expect(graph.nodes.some((node) => node.id === "write" || node.name === "write" || node.direction === "outgoing")).toBe(true);
    expect(graph.edges.length).toBeGreaterThan(0);
  });

  it("finds a shortest call path across methods", () => {
    const indexer = indexed();
    const pathResult = findShortestCallPath(indexer, "hr_service.hire", "employee.display");
    expect(pathResult.found).toBe(true);
    expect(pathResult.path[0]?.id).toBe("hr_service.hire");
    expect(pathResult.path.at(-1)?.id).toBe("employee.display");
    expect(pathResult.path.length).toBeGreaterThanOrEqual(2);
  });

  it("filters graph nodes by name", () => {
    const indexer = indexed();
    const hire = indexer.resolveMethod("hire", "hr_service")!;
    const graph = buildCallGraph(
      indexer,
      {
        kind: "method",
        name: "hire",
        owner: "hr_service",
        filePath: hire.filePath,
        range: hire.range,
        selectionRange: hire.range,
      },
      { depth: 2, filter: "display" },
    );
    expect(graph.nodes.every((node) => node.direction === "root" || node.label.toLowerCase().includes("display") || node.name.toLowerCase().includes("display"))).toBe(true);
  });
});
