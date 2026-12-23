# Emacs to VS Code Migration

Modern VS Code shortcuts are the default. Smallworld Emacs chords (`F2` / `F3`) are optional and stay off until you set `magik.emacsKeybindings.enabled` to `true`.

## Default VS Code shortcuts

| Action | VS Code | Command |
| --- | --- | --- |
| Class Browser / Method Finder | `Ctrl+Alt+M` | `magik.openClassBrowser` |
| Transmit method/block | `Ctrl+Alt+Enter`, `Ctrl+Shift+M`, `Ctrl+Alt+B` | `magik.transmitMethod` |
| Transmit region | `Ctrl+Alt+R` | `magik.transmitRegion` |
| Load file | `Ctrl+Alt+L` | `magik.loadFile` |
| Jump to source | `F12` or `Ctrl+Alt+J` | Go to Definition / `magik.jumpToDefinition` |
| Focus Magik terminal | `Ctrl+Alt+G` | `magik.focusSession` |
| Traceback | `Ctrl+Alt+D` | `magik.showTraceback` |
| Trace method | `Ctrl+Alt+T` | `magik.toggleTrace` |
| Pragma | `Ctrl+Alt+P` | `magik.insertPragma` |
| Apropos | `Ctrl+Alt+A` | `magik.apropos` |
| Reload module | `Ctrl+Alt+U` | `magik.loadModule` |

## Optional Emacs chords

Enable with:

```json
{
  "magik.emacsKeybindings.enabled": true
}
```

| Smallworld Emacs | Optional VS Code chord | Command |
| --- | --- | --- |
| `F3 F3` Class Browser | `F3 F3` | Open Class Browser / Method Finder |
| `F2 b` transmit method/block | `F2 b` | Transmit current method / exemplar / block |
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
| Transmit method | Smart chunk detection: pragma + `_method` / exemplar / `_block` + `$` |
| Class Browser `method_finder` | Dual-mode Method Finder: workspace index + optional live process |
| Family tree | Type hierarchy provider and Class Browser inheritance nodes |
| `gis_aliases` + `runalias` | `magik.sessionProfiles` |
| Custom site `.bat` files | `kind: "custom"` launchers with optional `envScript` |
