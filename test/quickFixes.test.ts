import { describe, expect, it } from "vitest";
import { diagnoseMagik } from "../src/language/diagnostics";
import { applyQuickFix, collectMagikQuickFixes } from "../src/language/quickFixes";

describe("Magik quick fixes", () => {
  it("inserts a missing _pragma", () => {
    const source = "_method employee.foo()\n_endmethod\n$\n";
    const fix = collectMagikQuickFixes(source).find((item) => item.diagnosticCode === "missing-pragma");
    expect(fix).toBeDefined();
    const next = applyQuickFix(source, fix!);
    expect(next).toContain("_pragma(classify_level=basic, topic={})");
    expect(diagnoseMagik(next).some((item) => item.code === "missing-pragma")).toBe(false);
  });

  it("appends a missing $ terminator", () => {
    const source = "def_slotted_exemplar(:employee, {}, {})\n";
    const fix = collectMagikQuickFixes(source).find((item) => item.diagnosticCode === "missing-dollar");
    expect(fix).toBeDefined();
    expect(applyQuickFix(source, fix!)).toContain("$");
  });

  it("closes an unmatched _endmethod", () => {
    const source = "_pragma(classify_level=basic, topic={demo})\n_method employee.foo()\n\twrite(1)\n";
    const fix = collectMagikQuickFixes(source).find((item) => item.diagnosticCode === "unclosed-block");
    expect(fix?.title).toContain("_endmethod");
    expect(applyQuickFix(source, fix!)).toContain("_endmethod");
  });
});
