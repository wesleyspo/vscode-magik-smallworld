import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect, it } from "vitest";
import { detectTransmitChunk } from "../src/language/blockDetector";
import { exemplarsOf, methodsOf, parseMagik } from "../src/language/parser";
import { tokenize } from "../src/language/lexer";

const employeePath = path.join(__dirname, "fixtures/demo_product/modules/demo_module/source/employee.magik");
const employeeSource = fs.readFileSync(employeePath, "utf8");

describe("Magik lexer", () => {
  it("tokenizes keywords, symbols, assignment, and $", () => {
    const tokens = tokenize('_method employee.new()\n\t_return :ok\n_endmethod\n$\n');
    expect(tokens.some((token) => token.value === "_method")).toBe(true);
    expect(tokens.some((token) => token.kind === "symbol" && token.value === ":ok")).toBe(true);
    expect(tokens.some((token) => token.kind === "dollar")).toBe(true);
  });

  it("keeps doc comments and ignores hashes inside strings", () => {
    const tokens = tokenize('## docs\nwrite("a # b")\n');
    expect(tokens.some((token) => token.kind === "docComment")).toBe(true);
    expect(tokens.some((token) => token.kind === "string" && token.value.includes("#"))).toBe(true);
  });
});

describe("Magik parser", () => {
  it("indexes package, exemplar, slots, parents, methods, pragmas, and shared data", () => {
    const parsed = parseMagik(employeeSource, employeePath);
    expect(parsed.packageName).toBe("sw");

    const exemplars = exemplarsOf(parsed);
    expect(exemplars).toHaveLength(1);
    expect(exemplars[0]?.name).toBe("employee");
    expect(exemplars[0]?.parents).toContain("person");
    expect(exemplars[0]?.slots).toEqual(expect.arrayContaining(["name", "salary"]));
    expect(exemplars[0]?.pragma?.classifyLevel).toBe("basic");
    expect(exemplars[0]?.pragma?.topics).toEqual(expect.arrayContaining(["demo", "hr"]));

    const methods = methodsOf(parsed);
    expect(methods.map((method) => method.name)).toEqual(expect.arrayContaining(["new", "init", "display"]));
    const init = methods.find((method) => method.name === "init");
    expect(init?.owner).toBe("employee");
    expect(init?.visibility).toBe("private");
    expect(init?.parameters.map((parameter) => parameter.name)).toEqual(["name", "salary"]);
    expect(init?.pragma?.classifyLevel).toBe("restricted");

    expect(parsed.definitions.some((definition) => definition.kind === "shared" && definition.name === "default_salary")).toBe(true);
    expect(parsed.definitions.some((definition) => definition.kind === "slotAccess" && definition.name === "name")).toBe(true);
  });

  it("parses mixins and inheritance across files", () => {
    const manager = parseMagik(fs.readFileSync(path.join(__dirname, "fixtures/demo_product/modules/demo_module/source/manager.magik"), "utf8"));
    const mixin = exemplarsOf(manager).find((definition) => definition.kind === "mixin");
    const exemplar = exemplarsOf(manager).find((definition) => definition.name === "manager");
    expect(mixin?.name).toBe("named_mixin");
    expect(exemplar?.parents).toContain("employee");
  });
});

describe("transmit chunk detection", () => {
  it("selects the enclosing method with pragma and $ terminator", () => {
    const chunk = detectTransmitChunk(employeeSource, 16);
    expect(chunk.kind).toBe("method");
    expect(chunk.text).toContain("_pragma(classify_level=basic, topic={demo})");
    expect(chunk.text).toContain("_method employee.new");
    expect(chunk.text.trim().endsWith("$")).toBe(true);
  });

  it("selects an exemplar definition", () => {
    const chunk = detectTransmitChunk(employeeSource, 7);
    expect(chunk.kind).toBe("exemplar");
    expect(chunk.text).toContain("def_slotted_exemplar(:employee");
  });
});
