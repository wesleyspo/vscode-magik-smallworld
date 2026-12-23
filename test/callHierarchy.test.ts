import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect, it } from "vitest";
import { extractCalls, extractFileCalls, messageKeyAt } from "../src/language/callExtractor";
import { collectIncomingCalls, collectOutgoingCalls, prepareCallHierarchyTarget } from "../src/language/callHierarchy";
import { WorkspaceIndexer } from "../src/indexer/workspaceIndexer";

const root = path.join(__dirname, "fixtures/demo_product");
const employeePath = path.join(root, "modules/demo_module/source/employee.magik");
const managerPath = path.join(root, "modules/demo_module/source/manager.magik");
const hirePath = path.join(root, "modules/demo_module/source/hr_service.magik");

function indexed(): WorkspaceIndexer {
  const indexer = new WorkspaceIndexer();
  indexer.indexRoots({ roots: [root] });
  return indexer;
}

describe("Magik call extraction", () => {
  it("extracts _self, _clone, _super, implicit, perform, assignment, chained, and global calls", () => {
    const source = `
_method demo.run()
	_self.display()
	_clone.init(name)
	_super.init(name)
	obj.foo()
	.bar()
	perform(:refresh)
	emp.perform(:display)
	x.prop << val
	write(.name)
	a.b().c()
	# ignored.comment()
	write("string.not_a_call()")
_endmethod
`;
    const calls = extractCalls(source);
    const names = calls.map((call) => `${call.kind}:${call.name}`);
    expect(names).toEqual(expect.arrayContaining(["self:display", "clone:init", "super:init", "receiver:foo", "implicit:bar", "perform:refresh", "perform:display", "assignment:prop", "global:write", "receiver:b", "chained:c"]));
    expect(names.filter((item) => item === "implicit:display" || item === "chained:run")).toEqual([]);
    expect(calls.some((call) => call.name === "comment")).toBe(false);
    expect(calls.some((call) => call.name === "not_a_call")).toBe(false);
  });

  it("attaches extracted calls to the enclosing method", () => {
    const extracted = extractFileCalls(fs.readFileSync(employeePath, "utf8"), employeePath);
    expect(extracted.some((call) => call.caller.name === "new" && call.name === "init")).toBe(true);
    expect(extracted.some((call) => call.caller.name === "greet" && call.name === "display")).toBe(true);
  });
});

describe("Call Hierarchy", () => {
  it("prepares hierarchy on a method definition and on a call site", () => {
    const indexer = indexed();
    const employee = fs.readFileSync(employeePath, "utf8");
    const onDef = prepareCallHierarchyTarget(indexer, employee, employeePath, 42, 20);
    expect(onDef?.name).toBe("greet");
    expect(onDef?.owner).toBe("employee");

    const onCall = prepareCallHierarchyTarget(indexer, employee, employeePath, 43, 10);
    expect(onCall?.name).toBe("display");
    expect(onCall?.owner).toBe("employee");
  });

  it("finds incoming callers including _self, receiver, perform, and inherited names", () => {
    const indexer = indexed();
    const display = indexer.resolveMethod("display", "employee");
    expect(display).toBeDefined();
    const incoming = collectIncomingCalls(indexer, {
      kind: "method",
      name: "display",
      owner: "employee",
      filePath: display!.filePath,
      range: display!.range,
      selectionRange: display!.range,
    });
    const labels = incoming.map((item) => (item.from.owner ? `${item.from.owner}.${item.from.name}` : item.from.name));
    expect(labels).toEqual(expect.arrayContaining(["employee.greet", "manager.describe", "manager.add_report", "hr_service.hire", "hr_service.announce"]));
    expect(incoming.every((item) => item.fromRanges.length > 0)).toBe(true);
  });

  it("finds outgoing callees and resolves inherited methods", () => {
    const indexer = indexed();
    const describeMethod = indexer.resolveMethod("describe", "manager");
    expect(describeMethod).toBeDefined();
    const outgoing = collectOutgoingCalls(indexer, {
      kind: "method",
      name: "describe",
      owner: "manager",
      filePath: describeMethod!.filePath,
      range: describeMethod!.range,
      selectionRange: describeMethod!.range,
    }, fs.readFileSync(managerPath, "utf8"));
    const labels = outgoing.map((item) => (item.to.owner ? `${item.to.owner}.${item.to.name}` : item.to.name));
    expect(labels).toEqual(expect.arrayContaining(["employee.display", "employee.greet"]));
  });

  it("resolves message keys used by hover and go to definition", () => {
    const source = fs.readFileSync(hirePath, "utf8");
    const hit = messageKeyAt(source, 13, 18);
    expect(hit?.key).toBe("employee_hired");
  });
});
