import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect, it } from "vitest";
import { collectMagikCodeLenses } from "../src/language/codeLens";

describe("Magik CodeLens", () => {
  it("adds compile, references, hierarchy, and trace lenses on methods and exemplars", () => {
    const source = fs.readFileSync(path.join(__dirname, "fixtures/demo_product/modules/demo_module/source/employee.magik"), "utf8");
    const lenses = collectMagikCodeLenses(source);
    expect(lenses.some((lens) => lens.action === "compile" && lens.symbol === "employee.new")).toBe(true);
    expect(lenses.some((lens) => lens.action === "trace" && lens.symbol === "employee.display")).toBe(true);
    expect(lenses.some((lens) => lens.action === "hierarchy" && lens.symbol === "employee")).toBe(true);
    expect(lenses.filter((lens) => lens.symbol === "employee.new").map((lens) => lens.title)).toEqual(
      expect.arrayContaining(["Compile", "References", "Hierarchy", "Trace", "Call Hierarchy", "Call Graph"]),
    );
  });
});
