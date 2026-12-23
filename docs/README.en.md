# Magik Smallworld — English Guide

This guide is written for Smallworld analysts and Magik developers. Section 1 covers the tasks you repeat every day. Section 2 is the complete command, setting, and packaging reference.

Portuguese version: [README.pt-BR.md](README.pt-BR.md)  
Presentation site: [index.html](index.html)

---

## Section 1 — Everyday Essentials

### 1. Open an image (open/closed) or a `.bat` session

1. Install the extension and open a folder that contains `.magik` files.
2. Set `magik.smallworldGis` to your GIS product root.
3. Add a profile in `magik.sessionProfiles`.

Closed image via `gis_aliases`:

```json
{
  "name": "gis-closed",
  "kind": "alias",
  "imageType": "closed",
  "aliasName": "gis_image",
  "aliasFile": "C:/gis/config/gis_aliases",
  "envScript": "C:/gis/config/environment.bat",
  "executable": "runalias",
  "cli": true
}
```

Open image: set `"imageType": "open"`. If the alias name does not already contain `open`, the extension appends `_open`.

Enterprise `.bat` launcher:

```json
{
  "name": "app-dev",
  "kind": "custom",
  "launcher": "C:/gis/launchers/start_app_dev.bat",
  "envScript": "C:/gis/config/environment.bat",
  "cwd": "C:/gis/launchers"
}
```

`envScript` runs in the same `cmd.exe` / PowerShell / shell session **before** the launcher, so variables such as `APPLICATION_ENVIRONMENT`, datastore settings, and `SMALLWORLD_GIS` are inherited.

4. Open the Magik Activity Bar and click **Start Session**.
5. The Sessions view and status bar show the active session. Press `Ctrl+Alt+G` to focus the Magik terminal.

### 2. Compile methods in real time

1. Start or select a session.
2. Place the cursor in a method and press **`Ctrl+Alt+Enter`**, `Ctrl+Shift+M`, or `Ctrl+Alt+B`. The extension sends the enclosing `_pragma` + `_method` / exemplar / `_block` and adds `$` when needed.
3. Select a region and press **`Ctrl+Alt+R`** to transmit only that text.
4. Press **`Ctrl+Alt+L`** to send `load_file("<path>")$`.
5. Use the Command Palette action **Magik: Transmit Buffer** to send the whole buffer.
6. Press **`Ctrl+Alt+U`** to reload the nearest module with `sw_module_manager.load_module(:name)$`.

Watch the Magik terminal for compiler messages.

### 3. Search the Class Browser / Method Finder and jump to code

1. Press **`Ctrl+Alt+M`**. The Class Browser view opens and Method Finder asks for a query.
2. Type a method name, `exemplar.method`, or Class Browser flags such as `asset.display *b *loc`.
3. Select a result to open the source file.
4. Press **`F12`** or **`Ctrl+Alt+J`** to jump to the definition under the cursor, or back to the last Method Finder hit.

Emacs users can enable `F3 F3` and `F2 j` with `magik.emacsKeybindings.enabled`.

### 4. Debug in the active session

1. Open **Run and Debug** and choose **Attach to Active Magik Session**, or launch a profile.
2. Set breakpoints in a `.magik` file.
3. Press **`Ctrl+Alt+D`** to send `!traceback!$`.
4. Use the Debug Console to evaluate Magik against the live session.
5. Press **`Ctrl+Alt+T`** to trace or untrace the method at the cursor.
6. Use **Magik: Session Command Presets** for `system.gc()`, loaded modules, `show_slots`, and related one-click commands.

### 5. Format, find references, and explore hierarchy

1. Format the file with the Magik formatter (`Shift+Alt+F`).
2. Use **Go to Definition**, **Find All References**, and hover for pragma, module, and parent information.
3. Open **Type Hierarchy** or the Class Browser tree to walk Products → Modules → Exemplars → Methods across folders.
4. CodeLens above `_method`, `def_slotted_exemplar`, and `def_mixin` offers **Compile**, **References**, **Hierarchy**, and **Trace**.
5. Completion is receiver-aware (`_self.`, `_super.`, `rope.`, locals assigned from `rope.new()`), includes inherited methods and slots, and Signature Help appears while typing calls. Hover shows signature, inheritance, pragma, module, and `##` docs.
6. Quick Fix (`Ctrl+.`) can insert a missing `_pragma`, append `$`, or close `_endmethod` / `_endif` / `_endloop` / `_endblock`.
7. Press Enter to auto-indent. Bare keywords such as `method` become `_method` when auto-underscore is enabled. Use **Indent File** for indentation-only Git diffs, or **Format Document** to also normalize operators.
8. Snippets (`method`, `pragma`, `exemplar`, `header`, …), folding, local rename, compile current line, and `gis_aliases` CodeLens are available. Extra linter checks cover private/basic pragmas, missing `##` docs, unused locals, and locals that shadow exemplars.
9. Place the cursor on a method or call and press **`Shift+Alt+H`** for Call Hierarchy. Use **Magik: Show Call Graph** for a multi-hop incoming/outgoing view, or **Magik: Find Call Path Between Two Methods** for the shortest hop sequence. **Magik: Query Live Session for Method Senders & Hierarchy** asks the active image (and `method_finder` when present) about runtime definitions, including methods that exist only in a closed image.
10. `.msg` files appear in Outline (`Ctrl+Shift+O`). Hover or `F12` on `message(:key)`, `_self.message(:key)`, or `message_handler.human_string(:key)` to preview the catalog text and jump to the `:key` entry.

---

## Section 2 — Complete Reference

### Commands

| Command | Purpose |
| --- | --- |
| `magik.startSession` | Start a configured session profile |
| `magik.stopSession` / `magik.restartSession` | Stop or restart a session |
| `magik.selectActiveSession` | Choose the active session |
| `magik.focusSession` | Focus the Magik terminal (`Ctrl+Alt+G`) |
| `magik.transmitMethod` / `magik.transmitMethodOrBlock` | Transmit method, exemplar, or block (`Ctrl+Alt+Enter`) |
| `magik.transmitBuffer` | Transmit the whole buffer |
| `magik.transmitRegion` | Transmit the selection (`Ctrl+Alt+R`) |
| `magik.loadFile` | `load_file` the current file (`Ctrl+Alt+L`) |
| `magik.loadModule` | Reload the nearest module (`Ctrl+Alt+U`) |
| `magik.jumpToDefinition` | Jump to source (`F12` / `Ctrl+Alt+J`) |
| `magik.openClassBrowser` | Open Class Browser / Method Finder (`Ctrl+Alt+M`) |
| `magik.methodFinder` | Method Finder QuickPick |
| `magik.openMethodFinderPanel` | Method Finder web panel |
| `magik.showTraceback` | Send `!traceback!$` (`Ctrl+Alt+D`) |
| `magik.toggleTrace` | Trace or untrace the method (`Ctrl+Alt+T`) |
| `magik.insertPragma` | Insert or update `_pragma` (`Ctrl+Alt+P`) |
| `magik.apropos` | Apropos search in the live session (`Ctrl+Alt+A`) |
| `magik.inspectSymbol` | Evaluate the symbol at the cursor |
| `magik.interruptSession` | Interrupt the session |
| `magik.commandPresets` | One-click Magik session commands |
| `magik.reloadModifiedModules` | Reload modules changed since image start |
| `magik.scaffoldExemplar` | Insert `def_slotted_exemplar` boilerplate |
| `magik.scaffoldMethod` | Insert `_method` + `_pragma` + `##` docs |
| `magik.reindexWorkspace` | Rebuild the workspace index |
| `magik.nextMethod` / `magik.previousMethod` | Move between methods |
| `magik.showCallHierarchy` | Open Call Hierarchy (`Shift+Alt+H`) |
| `magik.showCallGraph` | Show incoming and outgoing Call Graph |
| `magik.findCallPath` | Find the shortest call path between two methods |
| `magik.queryLiveRuntimeCalls` | Query the live session for senders and inheritance |

### Default keybindings

| Shortcut | Command |
| --- | --- |
| `Ctrl+Alt+M` | Open Class Browser / Method Finder |
| `Ctrl+Alt+Enter` / `Ctrl+Shift+M` / `Ctrl+Alt+B` | Transmit method or block |
| `Ctrl+Alt+R` | Transmit region |
| `Ctrl+Alt+L` | Load file |
| `Ctrl+Alt+J` / `F12` | Jump to definition |
| `Ctrl+Alt+G` | Focus Magik terminal |
| `Ctrl+Alt+D` | Show traceback |
| `Ctrl+Alt+T` | Trace / untrace method |
| `Ctrl+Alt+P` | Insert or update `_pragma` |
| `Ctrl+Alt+A` | Apropos |
| `Ctrl+Alt+U` | Load / reload module |
| `Shift+Alt+H` | Call Hierarchy |

### Optional Emacs keybindings

Set `"magik.emacsKeybindings.enabled": true` to restore `F3 F3`, `F2 b`, `F2 j`, `F2 r`, `F2 l`, `F2 g`, `F2 d`, `F2 t`, `F2 p`, `F2 a`, and `F2 m`.

### CodeLens, Quick Fixes, diagnostics, snippets

- **CodeLens** appears on `_method`, `def_slotted_exemplar`, `def_mixin`, and `gis_aliases` stanzas.
- **Quick Fixes** handle `missing-pragma`, `missing-dollar`, and `unclosed-block`.
- **Diagnostics** report unclosed blocks, missing `$`, missing `_pragma`, private/basic pragma, missing `##` docs, unused locals, and locals that shadow exemplars.
- **Snippets**: `abstract`, `block`, `catch`, `mixin`, `property`, `exemplar`/`object`, `operator`, `condition`, `raise`, `slot`, `constant`, `var`, `for`, `if`, `ifelse`, `iter`, `lock`, `loop`, `method`, `over`, `package`, `pragma`, `private`, `proc`, `protect`, `test`, `encoding`, `try`, `header`.
- **Folding** covers Magik blocks, exemplar definitions, and consecutive comment lines.
- **Rename** is limited to locals and parameters inside the enclosing `_method` or `_proc`.

### Settings

| Setting | Purpose |
| --- | --- |
| `magik.smallworldGis` | GIS product root (`SMALLWORLD_GIS`) |
| `magik.productPaths` | Extra product trees to index |
| `magik.sessionProfiles` | Named launch profiles |
| `magik.defaultSessionProfile` | Default Start Session profile |
| `magik.emacsKeybindings.enabled` | Optional Emacs `F2` / `F3` chords (default `false`) |
| `magik.formatting.indentChar` / `indentWidth` / `trimTrailingWhitespace` / `insertFinalNewline` / `formatOperators` / `autoUnderscoreKeywords` | Indent, format, and auto-`_` |
| `magik.format.indentSize` / `insertSpaces` / `dollarOnOwnLine` | Legacy formatter aliases |
| `magik.diagnostics.missingDollar` / `missingPragma` | Linter toggles |
| `magik.methodFinder.mode` / `host` / `port` / `maxResults` | Workspace, live, or merged search |
| `magik.session.promptPattern` | Prompt detection regex |
| `magik.index.exclude` | Indexer exclude globs |
| `magik.callGraph.depth` | Default Call Graph hop depth (1–6, default 3) |
| `magik.codegraphy.enabled` / `cliPath` / `graphFile` | Optional CodeGraphy bridge (`auto` by default). The extension works without CodeGraphy. |

### Session profile schema

| Field | Purpose |
| --- | --- |
| `name` | Display name |
| `kind` | `alias`, `executable`, or `custom` |
| `imageType` | `open` or `closed` |
| `aliasName` / `aliasFile` | `gis_aliases` entry |
| `executable` | `runalias`, `gis`, `sw_magik_win32`, `sw_magik_motif` |
| `environmentBat` | Passed to `runalias` as `-e` |
| `envScript` | Sourced in the same shell before the launcher |
| `launcher` / `command` / `args` | Custom `.bat` `.cmd` `.ps1` `.sh` or executable |
| `cwd` / `env` | Working directory and extra variables |
| `cli` | Pass `-cli` for a Magik console |

### `launch.json`

```json
{
  "type": "magik",
  "request": "launch",
  "name": "Launch Magik Session",
  "profile": "gis-closed"
}
```

```json
{
  "type": "magik",
  "request": "attach",
  "name": "Attach to Active Magik Session"
}
```

### Live `method_finder` protocol

When `magik.methodFinder.port` is greater than 0, the extension connects to `host:port`, sends one JSON line `{ "type": "query", "query": { ... } }`, and reads one JSON line of hits. If the socket is unavailable, the workspace index remains the source of truth. In `auto` mode, live session listings are merged with workspace results.

### Package and publish

```bash
npm ci
npm run compile
npm run lint
npm test
npm run package
```

See [PUBLISHING.md](PUBLISHING.md) for Marketplace and Open VSX steps.
