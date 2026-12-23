import * as path from "node:path";
import { describe, expect, it } from "vitest";
import { parseLoadList, parseModuleDef, parseProductDef } from "../src/indexer/defFileParser";
import { WorkspaceIndexer } from "../src/indexer/workspaceIndexer";
import * as fs from "node:fs";

const root = path.join(__dirname, "fixtures/demo_product");

describe("def file parsers", () => {
  it("parses product.def, module.def, and load_list.txt", () => {
    const product = parseProductDef(fs.readFileSync(path.join(root, "product.def"), "utf8"), path.join(root, "product.def"));
    const moduleDef = parseModuleDef(fs.readFileSync(path.join(root, "modules/demo_module/module.def"), "utf8"), path.join(root, "modules/demo_module/module.def"));
    const loadList = parseLoadList(fs.readFileSync(path.join(root, "modules/demo_module/load_list.txt"), "utf8"), path.join(root, "modules/demo_module/load_list.txt"));
    expect(product.name).toBe("demo_product");
    expect(product.modules).toContain("demo_module");
    expect(moduleDef.requires).toContain("sw_core");
    expect(loadList.files).toContain("employee.magik");
  });
});

describe("workspace indexer", () => {
  it("indexes exemplars, mixins, inheritance, methods, and module metadata", () => {
    const indexer = new WorkspaceIndexer();
    const snapshot = indexer.indexRoots({ roots: [root] });
    expect(snapshot.modules[0]?.name).toBe("demo_module");
    expect(snapshot.products[0]?.name).toBe("demo_product");

    const employee = snapshot.definitions.find((definition) => definition.kind === "exemplar" && definition.name === "employee");
    const manager = snapshot.definitions.find((definition) => definition.kind === "exemplar" && definition.name === "manager");
    expect(employee?.moduleName).toBe("demo_module");
    expect(employee?.productName).toBe("demo_product");
    expect(manager?.parents).toContain("employee");
    expect(indexer.parentsOf("manager")).toEqual(expect.arrayContaining(["employee", "person"]));
    expect(indexer.childrenOf("employee").some((child) => child.name === "manager")).toBe(true);

    const display = indexer.findDefinitions("display", "employee");
    expect(display[0]?.pragma?.classifyLevel).toBe("basic");
    expect(snapshot.definitions.some((definition) => definition.kind === "mixin" && definition.name === "named_mixin")).toBe(true);
  });
});
