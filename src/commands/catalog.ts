export interface KeybindingCatalogEntry {
  key: string;
  command: string;
  description: string;
}

/**
 * Canonical Emacs-aligned chords. Tests assert package.json stays in sync.
 */
export const EMACS_KEYBINDING_CATALOG: KeybindingCatalogEntry[] = [
  { key: "f2 b", command: "magik.transmitMethod", description: "Transmit method or block" },
  { key: "f2 f2", command: "magik.transmitBuffer", description: "Transmit entire buffer" },
  { key: "shift+f2 b", command: "magik.transmitBuffer", description: "Transmit entire buffer" },
  { key: "f2 r", command: "magik.transmitRegion", description: "Transmit region" },
  { key: "f2 l", command: "magik.loadFile", description: "Load current file" },
  { key: "f2 j", command: "magik.jumpToDefinition", description: "Jump to method or source" },
  { key: "f2 g", command: "magik.focusSession", description: "Focus active Magik terminal" },
  { key: "f2 d", command: "magik.showTraceback", description: "Show traceback" },
  { key: "f2 t", command: "magik.toggleTrace", description: "Trace or untrace method" },
  { key: "f2 p", command: "magik.insertPragma", description: "Insert or update pragma" },
  { key: "f2 a", command: "magik.apropos", description: "Apropos search in live session" },
  { key: "f2 m", command: "magik.loadModule", description: "Load or reload module" },
  { key: "f3 f3", command: "magik.openClassBrowser", description: "Open Class Browser / Method Finder" },
  { key: "f2 z", command: "magik.methodFinder", description: "Legacy Method Finder alias" },
];
