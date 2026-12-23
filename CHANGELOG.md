# Changelog

All notable changes to the Magik Smallworld extension are documented in this file.

## [1.4.0] - 2026-12-23

### Added

- Native VS Code Call Hierarchy (`Shift+Alt+H`) for Magik methods, procs, slot accessors, and call sites, including `_self`, `_super`, `perform(:name)`, and inherited names.
- Multi-hop Call Graph explorer and shortest call path between two methods, with an interactive Webview, depth control, filter, and click-to-open.
- Live runtime introspection for method definitions, inheritance, and senders, with mock Magik responses for environments without Smallworld.
- Optional CodeGraphy bridge (`auto` / `on` / `off`) that merges exported JSON graphs and falls back to the native workspace indexer.
- `.msg` indexing, Outline navigation, duplicate-key diagnostics, and hover / Go to Definition from `message(:key)` and `message_handler.human_string(:key)`.

## [1.3.0] - 2026-12-23

### Added

- On-type indentation, optional auto-`_` keyword prefixing, and separate indent vs format commands.
- Full Magik snippet set, `gis_aliases` CodeLens, compile current line, folding, local rename, extra linter checks, and `.msg` highlighting.

## [1.2.0] - 2026-12-23

### Changed

- Modern VS Code shortcuts are now the default. Emacs `F2` / `F3` chords are optional and off unless `magik.emacsKeybindings.enabled` is true.

### Added

- Smallworld core library catalog, receiver-aware completion, slot and pragma completions, Signature Help, and richer hover.
- Marketplace PNG icon at `assets/icon.png` and a release workflow that packages the VSIX and can publish when `VSCE_PAT` is set.

## [1.1.0] - 2026-12-23

### Changed

- Aligned everyday chords with Smallworld Emacs: `F3 F3` opens the Class Browser / Method Finder, `F2 j` jumps to source, `F2 g` focuses the Magik terminal, `F2 d` shows a traceback, `F2 t` traces a method, `F2 p` edits `_pragma`, and `F2 a` runs apropos.
- `F2 z` remains a secondary Method Finder alias.

### Added

- CodeLens actions on methods, exemplars, and mixins.
- Quick fixes for missing `_pragma`, missing `$`, and unclosed blocks.
- `envScript` session profiles that source an environment script before the launcher.
- Magik command presets and exemplar/method scaffolding wizards.
- Analyst-first English and Portuguese documentation plus a GitHub Pages presentation site.

## [1.0.0] - 2026-12-23

### Added

- Magik language support for `.magik`, `module.def`, `product.def`, `load_list.txt`, and `gis_aliases`.
- Session manager with open/closed images, `gis_aliases`, and custom `.bat` / `.cmd` / `.ps1` / `.sh` launchers.
- Interactive Magik terminal with prompt detection, history, and status tracking.
- Emacs-style transmit workflow: method/block, region, file load, and module reload.
- Workspace Magik parser/indexer and dual-mode Method Finder (`F2 z`).
- Class Browser tree, go to definition, references, hover, completion, type hierarchy, formatter, and diagnostics.
- Magik debug adapter (`launch` and `attach`) with traceback parsing and Debug Console evaluation.
- Documentation in English and Brazilian Portuguese, plus Marketplace packaging and CI.
