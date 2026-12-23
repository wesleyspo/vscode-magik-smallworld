# Architecture

The extension is a TypeScript VS Code package bundled with esbuild. Language analysis lives in pure modules so unit tests run without the VS Code host.

```text
src/
  language/     lexer, parser, formatter, diagnostics, core library, completion, Signature Help, call extraction, Call Hierarchy, .msg parser
  indexer/      module/product/load_list parsers, workspace index, Method Finder, call graph, optional CodeGraphy bridge, live runtime query
  sessions/     profile command builder, envScript chaining, Pseudoterminal, presets
  debug/        traceback parser and inline debug adapter
  providers/    definition, references, hover, completion, symbols, type/call hierarchy, format
  ui/           Sessions tree, Class Browser, Method Finder QuickPick/panel
  views/        Call Graph Webview
  commands/     Emacs keybinding catalog
```

## Parser and indexer

The lexer skips comments and strings, then the resilient parser extracts:

- `_package` and `_pragma(classify_level=…, topic={…}, usage={…})`
- `def_slotted_exemplar`, `def_indexed_exemplar`, `def_mixin`, `def_enumeration`, `def_package`, `def_property`
- `_method` / `_private` / `_abstract` / `_iter` with receiver, parameters, and `##` docs
- `define_shared_constant` / `define_shared_variable` and slot accessors

`module.def`, `product.def`, and `load_list.txt` attach module and product names. Cross-module inheritance walks parent lists collected from exemplar definitions.

The indexer also records call sites (`_self`, `_super`, `_clone`, receiver sends, `perform(:name)`, assignment setters, chained calls, and globals) and `.msg` catalogs (`#% language`, `:message_key`, localized text). Call Hierarchy and the Call Graph BFS (depth 1–6, cycle-safe) read that index. An optional CodeGraphy JSON graph can add `call`, `inherit`, `magik:defines_method`, `magik:requires_module`, and cross-language edges; any load error falls back to the native indexer.

## Method Finder

1. Parse Class Browser input (`employee.display *b *loc`).
2. Query the workspace index.
3. Optionally query a live TCP method_finder helper or the active Magik session.
4. Merge hits and jump to source.

## Session manager

`buildSessionCommand` is a pure function:

- `alias` / `runalias` / `gis` / `sw_magik_*` with open/closed image handling
- custom `.bat` / `.cmd` / `.ps1` / `.sh` launchers with cwd and env
- optional `envScript` sourced in the same shell before the launcher

Each session is a VS Code Pseudoterminal around a child process. Prompt detection (`MagikSF>`, `Magik>`) drives idle/busy status.

## Debug adapter

The adapter is inline so it can use the same `SessionManager` as the terminal. It implements the DAP subset needed for launch, attach, breakpoints, stack traces, and Debug Console evaluation.

## Build

- `npm run compile` bundles `src/extension.ts` and `src/debug/debugAdapterMain.ts` into `dist/`
- `npm test` runs Vitest against the pure language/session/debug modules
- `npm run package` produces a Marketplace VSIX
