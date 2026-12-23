# Emacs to VS Code Migration

This extension follows the Smallworld Emacs workflow (`magik-mode`, `gis-mode`, `cb-mode` / `method_finder`). Chord keys stay behind `F2` / `F3` when `magik.emacsKeybindings.enabled` is true.

## Keybinding map

| Smallworld Emacs | VS Code | Command |
| --- | --- | --- |
| `F3 F3` Class Browser | `F3 F3` | Open Class Browser / Method Finder |
| `F2 b` transmit method/block | `F2 b` or `Ctrl+Enter` | Transmit current method / exemplar / block |
| Buffer transmit | `F2 F2` or `F2 Shift+B` | Transmit buffer |
| `F2 r` transmit region | `F2 r` | Transmit selection |
| Load file | `F2 l` | `load_file("<path>")$` |
| Jump to source | `F2 j` | Jump to method / source definition |
| Switch to GIS buffer | `F2 g` | Focus active Magik terminal |
| Traceback | `F2 d` | `!traceback!$` |
| Trace method | `F2 t` | Trace / untrace method at cursor |
| Pragma | `F2 p` | Insert or update `_pragma` |
| Apropos | `F2 a` | Apropos search in the live session |
| Reload module | `F2 m` | `sw_module_manager.load_module(:name)$` |
| Legacy Method Finder | `F2 z` | Secondary Method Finder alias |

## Workflow mapping

| Emacs | VS Code |
| --- | --- |
| `*gis*` / Magik shell buffer | Magik Pseudoterminal in the Sessions view |
| `F2 b` transmit | Smart chunk detection: pragma + `_method` / exemplar / `_block` + `$` |
| Class Browser `method_finder` | Dual-mode Method Finder: workspace index + optional live process |
| Family tree | Type hierarchy provider and Class Browser inheritance nodes |
| `gis_aliases` + `runalias` | `magik.sessionProfiles` |
| Custom site `.bat` files | `kind: "custom"` launchers with optional `envScript` |

## Suggested settings for Emacs users

```json
{
  "magik.emacsKeybindings.enabled": true,
  "editor.tabSize": 4,
  "editor.insertSpaces": true
}
```

Disable the chords if they clash with another extension: set `magik.emacsKeybindings.enabled` to `false`. `Ctrl+Enter` still transmits the current method.
