import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect, it } from "vitest";
import { EMACS_KEYBINDING_CATALOG } from "../src/commands/catalog";
import { insertOrUpdatePragma } from "../src/language/pragma";
import { MAGIK_COMMAND_PRESETS } from "../src/sessions/presets";
import { scaffoldExemplar, scaffoldMethod } from "../src/language/wizards";

describe("Emacs keybinding catalog", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, "../package.json"), "utf8")) as {
    contributes: { keybindings: Array<{ key: string; command: string }> };
  };

  it("exposes F3 F3 as the primary Class Browser shortcut and the everyday F2 chords", () => {
    for (const entry of EMACS_KEYBINDING_CATALOG) {
      expect(pkg.contributes.keybindings.some((binding) => binding.key === entry.key && binding.command === entry.command)).toBe(true);
    }
    const classBrowser = pkg.contributes.keybindings.find((binding) => binding.key === "f3 f3");
    expect(classBrowser?.command).toBe("magik.openClassBrowser");
  });
});

describe("pragma, presets, and wizards", () => {
  it("inserts a pragma above a method", () => {
    const edit = insertOrUpdatePragma("_method employee.foo()\n_endmethod\n", 1);
    expect(edit?.newText).toContain("_pragma(classify_level=basic, topic={})");
  });

  it("builds session command presets", () => {
    expect(MAGIK_COMMAND_PRESETS.some((preset) => preset.build("employee") === "!traceback!$")).toBe(true);
    expect(MAGIK_COMMAND_PRESETS.find((preset) => preset.id === "apropos")?.build("employee")).toBe('apropos("employee")$');
  });

  it("scaffolds exemplar and method boilerplate", () => {
    expect(scaffoldExemplar({ name: "asset", slots: ["id"], parents: ["gis_object"] })).toContain("def_slotted_exemplar(:asset");
    expect(scaffoldMethod({ owner: "asset", name: "new" })).toContain("_method asset.new()");
  });
});
