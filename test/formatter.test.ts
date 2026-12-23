import { describe, expect, it } from "vitest";
import { formatMagik } from "../src/language/formatter";

describe("Magik formatter", () => {
  it("indents methods, nested control structures, and pragmas", () => {
    const input = [
      "_pragma(classify_level=basic, topic={demo})",
      "_method employee.display()",
      "_if .salary > 0",
      "_then",
      "write(.name)",
      "_else",
      "write(\"unset\")",
      "_endif",
      "_endmethod",
      "$",
      "",
    ].join("\n");

    const formatted = formatMagik(input, { indentSize: 4, insertSpaces: true, dollarOnOwnLine: false });
    expect(formatted).toContain("    _if .salary > 0");
    expect(formatted).toContain("        write(.name)");
    expect(formatted).toContain("    _else");
    expect(formatted).toContain("_endmethod");
    expect(formatted.trim().endsWith("$")).toBe(true);
  });

  it("can place $ on its own line", () => {
    const formatted = formatMagik("write(1)$\n", { indentSize: 4, insertSpaces: true, dollarOnOwnLine: true });
    expect(formatted).toBe("write(1)\n$\n");
  });
});
