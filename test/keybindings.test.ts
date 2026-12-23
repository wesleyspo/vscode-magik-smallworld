import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect, it } from "vitest";
import { EMACS_KEYBINDING_CATALOG, MODERN_KEYBINDING_CATALOG } from "../src/commands/catalog";
import { insertOrUpdatePragma } from "../src/language/pragma";
import { MAGIK_COMMAND_PRESETS } from "../src/sessions/presets";
import { scaffoldExemplar, scaffoldMethod } from "../src/language/wizards";

describe("keybinding catalogs", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, "../package.json"), "utf8")) as {
    contributes: {
      keybindings: Array<{ key: string; command: string; when?: string }>;
      configuration: { properties: { "magik.emacsKeybindings.enabled": { default: boolean } } };
    };
  };

  it("defaults Emacs mode to off and exposes modern VS Code shortcuts", () => {
    expect(pkg.contributes.configuration.properties["magik.emacsKeybindings.enabled"].default).toBe(false);
    for (const entry of MODERN_KEYBINDING_CATALOG) {
      const binding = pkg.contributes.keybindings.find((item) => item.key === entry.key && item.command === entry.command);
      expect(binding).toBeDefined();
      expect(binding?.when ?? "").not.toContain("emacsKeybindings.enabled");
    }
  });

  it("keeps Emacs chords gated behind the optional toggle", () => {
    for (const entry of EMACS_KEYBINDING_CATALOG) {
      const binding = pkg.contributes.keybindings.find((item) => item.key === entry.key && item.command === entry.command);
      expect(binding?.when).toContain("config.magik.emacsKeybindings.enabled");
    }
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
