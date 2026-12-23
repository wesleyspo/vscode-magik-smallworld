export interface MagikCommandPreset {
  id: string;
  label: string;
  description: string;
  build: (symbol?: string) => string;
}

export const MAGIK_COMMAND_PRESETS: MagikCommandPreset[] = [
  {
    id: "traceback",
    label: "Show traceback",
    description: "Print the current Magik call stack",
    build: () => "!traceback!$",
  },
  {
    id: "apropos",
    label: "Apropos symbol",
    description: "Search the live image for a symbol name",
    build: (symbol) => `apropos("${symbol ?? ""}")$`,
  },
  {
    id: "print",
    label: "Print symbol",
    description: "Evaluate and print the symbol at the cursor",
    build: (symbol) => `${symbol ?? "_self"}$`,
  },
  {
    id: "show_slots",
    label: "Show slots",
    description: "Inspect slots of the symbol at the cursor",
    build: (symbol) => `${symbol ?? "_self"}.show_slots()$`,
  },
  {
    id: "list_modules",
    label: "List loaded modules",
    description: "Print modules currently loaded in the image",
    build: () => "sw_module_manager.modules.keys.as_simple_vector()$",
  },
  {
    id: "gc",
    label: "Run garbage collection",
    description: "Ask the Magik image to reclaim unused objects",
    build: () => "system.gc()$",
  },
  {
    id: "inspect_view",
    label: "Inspect dataset / view",
    description: "Print the current GIS view or dataset handle when available",
    build: () => "gis_program_manager.cached_dataset$",
  },
  {
    id: "reload_modified",
    label: "Reload modified modules",
    description: "Reload modules that changed since the image started",
    build: () => "sw_module_manager.reload_modified_modules()$",
  },
];

export function findPreset(id: string): MagikCommandPreset | undefined {
  return MAGIK_COMMAND_PRESETS.find((preset) => preset.id === id);
}
