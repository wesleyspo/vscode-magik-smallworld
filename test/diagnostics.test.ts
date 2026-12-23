import { describe, expect, it } from "vitest";
import { diagnoseMagik } from "../src/language/diagnostics";

describe("Magik diagnostics", () => {
  it("reports unclosed methods", () => {
    const diagnostics = diagnoseMagik("_method employee.foo()\n\twrite(1)\n");
    expect(diagnostics.some((item) => item.code === "unclosed-block")).toBe(true);
  });

  it("reports missing $ on top-level statements", () => {
    const diagnostics = diagnoseMagik("def_slotted_exemplar(:employee, {}, {})\n");
    expect(diagnostics.some((item) => item.code === "missing-dollar")).toBe(true);
  });

  it("reports methods without a preceding pragma", () => {
    const diagnostics = diagnoseMagik("_method employee.foo()\n_endmethod\n$\n");
    expect(diagnostics.some((item) => item.code === "missing-pragma")).toBe(true);
  });

  it("accepts a well-formed method", () => {
    const diagnostics = diagnoseMagik("_pragma(classify_level=basic, topic={demo})\n_method employee.foo()\n_endmethod\n$\n");
    expect(diagnostics.filter((item) => item.severity === "error")).toHaveLength(0);
    expect(diagnostics.some((item) => item.code === "missing-pragma")).toBe(false);
  });
});
