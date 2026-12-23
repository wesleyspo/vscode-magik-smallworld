import * as path from "node:path";
import { describe, expect, it } from "vitest";
import {
  loadCodeGraphyGraph,
  parseCodeGraphyJson,
  shouldUseCodeGraphy,
} from "../src/indexer/codegraphyBridge";
import { collectIncomingCalls } from "../src/language/callHierarchy";
import { WorkspaceIndexer } from "../src/indexer/workspaceIndexer";
import * as fs from "node:fs";

const graphFile = path.join(__dirname, "fixtures/codegraphy/graph.json");
const root = path.join(__dirname, "fixtures/demo_product");

describe("CodeGraphy bridge", () => {
  it("stays disabled when mode is off and has no native dependency", async () => {
    expect(
      shouldUseCodeGraphy({
        enabled: "off",
        cliPath: "codegraphy",
        workspaceRoots: [root],
      }),
    ).toBe(false);
    const loaded = await loadCodeGraphyGraph({
      enabled: "off",
      cliPath: "codegraphy-missing-binary",
      workspaceRoots: [root],
    });
    expect(loaded.available).toBe(false);
  });

  it("falls back when the CLI or graph file is missing", async () => {
    const loaded = await loadCodeGraphyGraph({
      enabled: "on",
      cliPath: "codegraphy-definitely-missing",
      graphFile: path.join(__dirname, "fixtures/codegraphy/does-not-exist.json"),
      workspaceRoots: [root],
    });
    expect(loaded.available).toBe(false);
  });

  it("ingests exported JSON nodes and call/inherit/module edges", async () => {
    const parsed = parseCodeGraphyJson(JSON.parse(fs.readFileSync(graphFile, "utf8")) as unknown, graphFile);
    expect(parsed.nodes.some((node) => node.id === "employee.display")).toBe(true);
    expect(parsed.edges.some((edge) => edge.kind === "call")).toBe(true);
    expect(parsed.edges.some((edge) => edge.kind === "inherit")).toBe(true);
    expect(parsed.edges.some((edge) => edge.kind === "magik:defines_method")).toBe(true);
    expect(parsed.edges.some((edge) => edge.kind === "magik:requires_module")).toBe(true);
    expect(parsed.edges.some((edge) => edge.kind === "magik:sql")).toBe(true);

    const loaded = await loadCodeGraphyGraph({
      enabled: "on",
      cliPath: "codegraphy",
      graphFile,
      workspaceRoots: [root],
    });
    expect(loaded.available).toBe(true);
    expect(loaded.graph?.edges.length).toBeGreaterThan(0);

    const indexer = new WorkspaceIndexer();
    indexer.indexRoots({ roots: [root] });
    const display = indexer.resolveMethod("display", "employee")!;
    const incoming = collectIncomingCalls(
      indexer,
      {
        kind: "method",
        name: "display",
        owner: "employee",
        filePath: display.filePath,
        range: display.range,
        selectionRange: display.range,
      },
      loaded.graph,
    );
    expect(incoming.some((item) => item.from.name === "hire" || item.from.detail?.includes("hire"))).toBe(true);
  });
});
