import * as path from "node:path";
import { describe, expect, it } from "vitest";
import { CORE_EXEMPLARS, CORE_GLOBALS, CORE_METHODS, coreMethodsFor, findCoreMethod } from "../src/language/coreLibrary";
import { collectCompletions, inferReceiverContext, resolveHover, resolveSignature } from "../src/language/intelligence";
import { WorkspaceIndexer } from "../src/indexer/workspaceIndexer";

const METHOD_SOURCE = [
  "_pragma(classify_level=basic, topic={demo})",
  "_method employee.display()",
  "\t_self.",
  "\trope.",
  "\tx << rope.new()",
  "\tx.",
  "\t.",
  "_endmethod",
  "$",
  "",
].join("\n");

describe("core library catalog", () => {
  it("includes the requested core exemplars, methods, and globals", () => {
    const names = CORE_EXEMPLARS.map((item) => item.name);
    for (const name of ["object", "rope", "simple_vector", "hash_table", "equality_hash_table", "property_list", "set", "gis_program_manager", "sw_module_manager", "system"]) {
      expect(names).toContain(name);
    }
    expect(CORE_METHODS.some((item) => item.owner === "rope" && item.name === "add")).toBe(true);
    expect(CORE_GLOBALS.map((item) => item.name)).toEqual(expect.arrayContaining(["write", "show", "print", "debug_print", "apropos", "load_file"]));
    expect(findCoreMethod("add", "rope")?.docs[0]).toMatch(/Appends/);
    expect(coreMethodsFor("equality_hash_table").some((item) => item.name === "at")).toBe(true);
  });
});

describe("receiver-aware completion", () => {
  const indexer = new WorkspaceIndexer();
  indexer.indexRoots({ roots: [path.join(__dirname, "fixtures/demo_product")] });

  it("infers _self, explicit exemplars, and local assignments", () => {
    expect(inferReceiverContext(METHOD_SOURCE, 3, 8).receiver).toBe("employee");
    expect(inferReceiverContext(METHOD_SOURCE, 4, 7).receiver).toBe("rope");
    expect(inferReceiverContext(METHOD_SOURCE, 6, 4).receiver).toBe("rope");
  });

  it("completes core and inherited methods plus slots", () => {
    const ropeItems = collectCompletions(METHOD_SOURCE, 4, 7, indexer);
    expect(ropeItems.some((item) => item.label === "add" && item.detail?.includes("rope.add"))).toBe(true);

    const selfItems = collectCompletions(METHOD_SOURCE, 3, 8, indexer);
    expect(selfItems.some((item) => item.label === "display")).toBe(true);
    expect(selfItems.some((item) => item.label === "name" && item.kind === "slot")).toBe(true);

    const slotItems = collectCompletions(METHOD_SOURCE, 7, 3, indexer);
    expect(slotItems.some((item) => item.kind === "slot" && item.label === "salary")).toBe(true);
  });

  it("completes pragma attributes and values", () => {
    const items = collectCompletions("_pragma(classify_level=", 1, 24);
    expect(items.some((item) => item.label === "basic")).toBe(true);
    expect(items.some((item) => item.label === "deprecated")).toBe(true);
    expect(items.some((item) => item.label === "topic={}")).toBe(true);
  });
});

describe("signature help and hover", () => {
  const indexer = new WorkspaceIndexer();
  indexer.indexRoots({ roots: [path.join(__dirname, "fixtures/demo_product")] });

  it("resolves core and workspace signatures with active parameters", () => {
    const core = resolveSignature("rope.add(", 1, 11, indexer);
    expect(core?.label).toContain("rope.add");
    expect(core?.parameters).toContain("element");

    const workspace = resolveSignature("employee.display(", 1, 18, indexer);
    expect(workspace?.label).toContain("employee.display");
    expect(workspace?.documentation).toContain("Module:");
  });

  it("builds rich hover information", () => {
    const hover = resolveHover("display", "employee", indexer);
    expect(hover?.signature).toContain("employee.display");
    expect(hover?.inheritance).toEqual(expect.arrayContaining(["employee", "person"]));
    expect(hover?.pragma).toMatch(/classify_level\s*=\s*basic/);
    expect(hover?.origin).toContain("demo_module");
  });
});
