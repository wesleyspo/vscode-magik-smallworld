import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect, it } from "vitest";
import { autoUnderscoreAt, autoUnderscoreLine } from "../src/language/autoUnderscore";
import { diagnoseMagik } from "../src/language/diagnostics";
import { collectFoldingRanges } from "../src/language/folding";
import { formatMagik, indentMagik } from "../src/language/formatter";
import { applyLocalRename, findLocalRenameTarget } from "../src/language/localRename";
import { indentLine, onTypeEdits } from "../src/language/onTypeFormat";
import { formatOperators } from "../src/language/operators";
import { parseGisAliases } from "../src/indexer/gisAliases";

const OPTIONS = { indentSize: 4, insertSpaces: true, autoUnderscoreKeywords: true };

describe("on-type indentation and auto-underscore", () => {
  it("indents a newline after _method and dedents _endmethod", () => {
    const source = "_method employee.display()\n";
    expect(indentLine("_method employee.display()\n\twrite(1)", 2, OPTIONS).startsWith("    ")).toBe(true);
    expect(indentLine("_method employee.display()\n    write(1)\n_endmethod", 3, OPTIONS)).toBe("_endmethod");
    const edits = onTypeEdits(source, 2, 1, "\n", OPTIONS);
    expect(edits[0]?.newText).toBe("    ");
  });

  it("prefixes bare keywords and leaves dotted names, strings, and comments alone", () => {
    expect(autoUnderscoreLine("method")).toBe("_method");
    expect(autoUnderscoreAt("if", 3)?.newText).toBe("_if");
    expect(autoUnderscoreAt(".method", 8)).toBeUndefined();
    expect(autoUnderscoreAt("foo_if", 7)).toBeUndefined();
    expect(autoUnderscoreAt('write("method")', 14)).toBeUndefined();
    expect(autoUnderscoreAt("# method", 9)).toBeUndefined();
  });
});

describe("indent vs format", () => {
  it("indents without changing operator spacing", () => {
    const source = "_method employee.display()\nx<<1\n_endmethod\n";
    const indented = indentMagik(source, { indentSize: 4, insertSpaces: true, dollarOnOwnLine: false });
    expect(indented).toContain("    x<<1");
    const formatted = formatMagik(source, { indentSize: 4, insertSpaces: true, dollarOnOwnLine: false, formatOperators: true });
    expect(formatted).toContain("x << 1");
    expect(formatOperators("employee.display ()")).toBe("employee.display()");
  });
});

describe("gis_aliases, folding, and local rename", () => {
  it("parses gis_aliases stanzas", () => {
    const stanzas = parseGisAliases(fs.readFileSync(path.join(__dirname, "fixtures/gis_aliases"), "utf8"));
    expect(stanzas.map((item) => item.name)).toEqual(["gis_image", "gis_image_open"]);
    expect(stanzas[0]?.line).toBe(1);
  });

  it("folds methods and comment blocks", () => {
    const source = "## docs\n## more\n_method employee.display()\n\twrite(1)\n_endmethod\n";
    const ranges = collectFoldingRanges(source);
    expect(ranges.some((range) => range.startLine === 3 && range.endLine === 5)).toBe(true);
    expect(ranges.some((range) => range.kind === "comment" && range.startLine === 1)).toBe(true);
  });

  it("renames a local variable inside the enclosing method only", () => {
    const source = "_method employee.display()\n\t_local count << 1\n\twrite(count)\n_endmethod\ncount << 2\n";
    const target = findLocalRenameTarget(source, 3, 9);
    expect(target?.name).toBe("count");
    const renamed = applyLocalRename(source, target!, "total");
    expect(renamed).toContain("_local total");
    expect(renamed).toContain("write(total)");
    expect(renamed).toContain("count << 2");
  });
});

describe("enhanced linter diagnostics", () => {
  it("warns on private basic pragma, missing docs, unused locals, and shadowed exemplars", () => {
    const source = [
      "_pragma(classify_level=basic, topic={demo})",
      "_private _method employee.secret()",
      "\t_local rope << 1",
      "\t_local unused << 2",
      "\twrite(rope)",
      "_endmethod",
      "$",
      "",
    ].join("\n");
    const diagnostics = diagnoseMagik(source, { missingDollar: true, missingPragma: true, knownExemplars: ["rope"] });
    expect(diagnostics.some((item) => item.code === "private-basic-pragma")).toBe(true);
    expect(diagnostics.some((item) => item.code === "missing-doc-comment")).toBe(true);
    expect(diagnostics.some((item) => item.code === "unused-local")).toBe(true);
    expect(diagnostics.some((item) => item.code === "shadowed-exemplar")).toBe(true);
  });
});
