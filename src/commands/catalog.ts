export interface KeybindingCatalogEntry {
  key: string;
  command: string;
  description: string;
  emacs?: boolean;
}

/**
 * Default modern VS Code shortcuts. Tests assert package.json stays in sync.
 */
export const MODERN_KEYBINDING_CATALOG: KeybindingCatalogEntry[] = [
  { key: "ctrl+alt+m", command: "magik.openClassBrowser", description: "Open Class Browser / Method Finder" },
  { key: "ctrl+alt+enter", command: "magik.transmitMethod", description: "Transmit method or block" },
  { key: "ctrl+shift+m", command: "magik.transmitMethod", description: "Transmit method or block" },
  { key: "ctrl+alt+b", command: "magik.transmitMethod", description: "Transmit method or block" },
  { key: "ctrl+alt+r", command: "magik.transmitRegion", description: "Transmit region" },
  { key: "ctrl+alt+l", command: "magik.loadFile", description: "Load current file" },
  { key: "ctrl+alt+g", command: "magik.focusSession", description: "Focus active Magik terminal" },
  { key: "ctrl+alt+d", command: "magik.showTraceback", description: "Show traceback" },
  { key: "ctrl+alt+t", command: "magik.toggleTrace", description: "Trace or untrace method" },
  { key: "ctrl+alt+p", command: "magik.insertPragma", description: "Insert or update pragma" },
  { key: "ctrl+alt+a", command: "magik.apropos", description: "Apropos search in live session" },
  { key: "ctrl+alt+u", command: "magik.loadModule", description: "Load or reload module" },
  { key: "ctrl+alt+j", command: "magik.jumpToDefinition", description: "Jump to method or source" },
];

/**
 * Optional Emacs-aligned chords, gated by magik.emacsKeybindings.enabled.
 */
export const EMACS_KEYBINDING_CATALOG: KeybindingCatalogEntry[] = [
  { key: "f2 b", command: "magik.transmitMethod", description: "Transmit method or block", emacs: true },
  { key: "f2 f2", command: "magik.transmitBuffer", description: "Transmit entire buffer", emacs: true },
  { key: "shift+f2 b", command: "magik.transmitBuffer", description: "Transmit entire buffer", emacs: true },
  { key: "f2 r", command: "magik.transmitRegion", description: "Transmit region", emacs: true },
  { key: "f2 l", command: "magik.loadFile", description: "Load current file", emacs: true },
  { key: "f2 j", command: "magik.jumpToDefinition", description: "Jump to method or source", emacs: true },
  { key: "f2 g", command: "magik.focusSession", description: "Focus active Magik terminal", emacs: true },
  { key: "f2 d", command: "magik.showTraceback", description: "Show traceback", emacs: true },
  { key: "f2 t", command: "magik.toggleTrace", description: "Trace or untrace method", emacs: true },
  { key: "f2 p", command: "magik.insertPragma", description: "Insert or update pragma", emacs: true },
  { key: "f2 a", command: "magik.apropos", description: "Apropos search in live session", emacs: true },
  { key: "f2 m", command: "magik.loadModule", description: "Load or reload module", emacs: true },
  { key: "f3 f3", command: "magik.openClassBrowser", description: "Open Class Browser / Method Finder", emacs: true },
  { key: "f2 z", command: "magik.methodFinder", description: "Legacy Method Finder alias", emacs: true },
];
