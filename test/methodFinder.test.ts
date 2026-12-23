import * as path from "node:path";
import { describe, expect, it } from "vitest";
import { mergeMethodFinderHits, parseMethodFinderInput, queryWorkspaceIndex } from "../src/indexer/methodFinderQuery";
import { parseLiveSessionHits } from "../src/indexer/liveMethodFinder";
import { WorkspaceIndexer } from "../src/indexer/workspaceIndexer";

describe("Method Finder query logic", () => {
  const indexer = new WorkspaceIndexer();
  indexer.indexRoots({ roots: [path.join(__dirname, "fixtures/demo_product")] });

  it("parses class.method queries and pragma flags", () => {
    const query = parseMethodFinderInput("employee.display *b *loc");
    expect(query.className).toBe("employee");
    expect(query.methodName).toBe("display");
    expect(query.classifyLevels).toContain("basic");
    expect(query.inheritance).toBe("local");
  });

  it("finds methods by class and name", () => {
    const hits = queryWorkspaceIndex(indexer, parseMethodFinderInput("employee.new"));
    expect(hits.some((hit) => hit.methodName === "new" && hit.className === "employee")).toBe(true);
  });

  it("filters by classify_level and module", () => {
    const hits = queryWorkspaceIndex(indexer, { methodName: "add_report", classifyLevels: ["advanced"], moduleName: "demo_module" });
    expect(hits).toHaveLength(1);
    expect(hits[0]?.className).toBe("manager");
  });

  it("includes inherited methods unless *loc is set", () => {
    const inherited = queryWorkspaceIndex(indexer, { className: "manager", methodName: "display", inheritance: "parents" });
    expect(inherited.some((hit) => hit.className === "employee" && hit.methodName === "display")).toBe(true);
    const local = queryWorkspaceIndex(indexer, { className: "manager", methodName: "display", inheritance: "local" });
    expect(local).toHaveLength(0);
  });

  it("merges live and workspace hits", () => {
    const merged = mergeMethodFinderHits(
      [{ className: "employee", methodName: "new", source: "workspace" }],
      [{ className: "employee", methodName: "new", source: "live" }, { className: "gis", methodName: "quit", source: "live" }],
    );
    expect(merged[0]?.source).toBe("live");
    expect(merged.some((hit) => hit.methodName === "quit")).toBe(true);
  });

  it("parses live session method listings", () => {
    const hits = parseLiveSessionHits("employee.new\nmanager.add_report\nMagikSF>");
    expect(hits).toHaveLength(2);
  });
});
