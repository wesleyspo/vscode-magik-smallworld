# Emacs to VS Code Migration

This extension modernizes the GE Smallworld Emacs workflow (`magik-mode`, `gis-mode`, `cb-mode` / `method_finder`). Chord keys stay behind `F2` when `magik.emacsKeybindings.enabled` is true.

## Keybinding map

| Emacs (classic / this extension) | VS Code | Command |
| --- | --- | --- |
| Transmit method (`F7` / `F2 m`) | `F2 b` or `Ctrl+Enter` | Transmit current method / exemplar / block |
| Transmit region (`F8` / `F2 r`) | `F2 r` | Transmit selection |
| Load file | `F2 l` | `load_file("<path>")$` |
| Class Browser / Method Finder (`F3 F3`) | `F2 z` | Method Finder |
| Start GIS (`F2 z` in some Emacs packs) | `F2 g` | Start Magik session |
| Reload module | `F2 m` | `sw_module_manager.load_module(:name)$` |
| Interrupt | `F2 i` | Interrupt session |
| Traceback | `F2 k` | `!traceback!$` |
| Next / previous method | `F2 ↓` / `F2 ↑` | Jump methods |

Classic Emacs used `F2 z` to start a GIS session and `F3 F3` for the Class Browser. This extension maps `F2 z` to Method Finder, matching the product request, and `F2 g` to session start.

## Workflow mapping

| Emacs | VS Code |
| --- | --- |
| `*gis*` / Magik shell buffer | Magik Pseudoterminal in the Sessions view |
| `F2 b` transmit | Smart chunk detection: pragma + `_method` / exemplar / `_block` + `$` |
| Class Browser `method_finder` | Dual-mode Method Finder: workspace index + optional live process |
| Family tree | Type hierarchy provider and Class Browser inheritance nodes |
| `gis_aliases` + `runalias` | `magik.sessionProfiles` |
| Custom site `.bat` files | `kind: "custom"` launchers |

## Suggested settings for Emacs users

```json
{
  "magik.emacsKeybindings.enabled": true,
  "editor.tabSize": 4,
  "editor.insertSpaces": true
}
```

Disable the chords if they clash with another extension: set `magik.emacsKeybindings.enabled` to `false`. `Ctrl+Enter` still transmits the current method.
