<p align="center">
  <img src="assets/banner.png" alt="Magik Smallworld for Visual Studio Code" width="100%" />
</p>

<p align="center">
  <a href="https://github.com/wesleyspo/vscode-magik-smallworld/actions/workflows/ci.yml"><img src="https://github.com/wesleyspo/vscode-magik-smallworld/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <img src="https://img.shields.io/badge/license-MIT-0B3D4A" alt="MIT License" />
  <img src="https://img.shields.io/badge/VS%20Code-%5E1.85-007ACC" alt="VS Code ^1.85" />
  <img src="https://img.shields.io/badge/language-Magik-F4C95D" alt="Magik" />
  <img src="https://img.shields.io/badge/docs-pt--BR%20%7C%20en-7ED0C6" alt="Docs in Portuguese and English" />
</p>

<p align="center">
  <a href="docs/README.pt-BR.md"><strong>Documentação em Português (BR)</strong></a>
  ·
  <a href="docs/README.en.md"><strong>English documentation</strong></a>
  ·
  <a href="docs/index.html"><strong>GitHub Pages presentation</strong></a>
</p>

# Magik Smallworld for Visual Studio Code

Everyday Smallworld Magik workflow in VS Code: open a GIS image, compile methods into a live session, search the Class Browser, jump to source, and debug without leaving the editor.

## Everyday essentials

| Task | How |
| --- | --- |
| Open an image or `.bat` session | Magik Activity Bar → **Start Session**, or Command Palette `Magik: Start Session` |
| Compile a method into the live image | `Ctrl+Alt+Enter`, `Ctrl+Shift+M`, or `Ctrl+Alt+B` |
| Compile a selection / load a file | `Ctrl+Alt+R` / `Ctrl+Alt+L` |
| Open Class Browser / Method Finder | `Ctrl+Alt+M` |
| Jump to the method source | `F12` or `Ctrl+Alt+J` |
| Show Call Hierarchy | `Shift+Alt+H` |
| Focus the Magik terminal | `Ctrl+Alt+G` |
| Show a traceback | `Ctrl+Alt+D` |

Start with [docs/README.pt-BR.md](docs/README.pt-BR.md) or [docs/README.en.md](docs/README.en.md). Both guides put daily analyst tasks first, then the full command reference.

## Feature showcase

| Area | What you get |
| --- | --- |
| Sessions | Open/closed images, `gis_aliases`, `runalias` / `gis` / `sw_magik_*`, custom `.bat` launchers, `envScript` chaining |
| Transmit | Method/block, buffer, region, `load_file`, module reload, apropos, trace, traceback |
| Class Browser | `Ctrl+Alt+M` Method Finder, workspace index, optional live `method_finder`, `F12` / `Ctrl+Alt+J` jump |
| Editor | On-type indent, auto-`_`, indent vs format, snippets, folding, local rename, CodeLens, quick fixes, hover, Signature Help |
| Call Hierarchy & Graph | `Shift+Alt+H`, multi-hop Call Graph, shortest call path, live senders, optional CodeGraphy merge |
| Messages | `.msg` Outline, duplicate-key diagnostics, hover and `F12` from `message(:key)` |
| Debug | `type: "magik"` launch/attach, breakpoints, Debug Console, `!traceback!` stacks |

## Workflow

```mermaid
flowchart LR
  Editor[Magik editor] -->|Ctrl+Alt+Enter / R / L| Session[Live Magik session]
  Editor -->|Ctrl+Alt+M| Browser[Class Browser / Method Finder]
  Browser -->|F12 / Ctrl+Alt+J| Editor
  Session -->|Ctrl+Alt+D traceback| Editor
  Session -->|Debug Console| Editor
```

## Default VS Code shortcuts

| Action | Shortcut |
| --- | --- |
| Class Browser / Method Finder | `Ctrl+Alt+M` |
| Compile method or block | `Ctrl+Alt+Enter`, `Ctrl+Shift+M`, `Ctrl+Alt+B` |
| Transmit region | `Ctrl+Alt+R` |
| Load file | `Ctrl+Alt+L` |
| Focus Magik terminal | `Ctrl+Alt+G` |
| Traceback | `Ctrl+Alt+D` |
| Trace / untrace | `Ctrl+Alt+T` |
| Insert / edit `_pragma` | `Ctrl+Alt+P` |
| Apropos | `Ctrl+Alt+A` |
| Reload module | `Ctrl+Alt+U` |
| Jump to definition | `F12` or `Ctrl+Alt+J` |
| Call Hierarchy | `Shift+Alt+H` |

Emacs chords (`F3 F3`, `F2 b`, `F2 j`, …) stay available after setting `"magik.emacsKeybindings.enabled": true`. See [docs/EMACS_MIGRATION.md](docs/EMACS_MIGRATION.md).

## Editor, snippets, and linter

- Enter auto-indents Magik blocks; typing `method` + space can become `_method` when `magik.formatting.autoUnderscoreKeywords` is true.
- `Magik: Indent Entire File` only changes indentation. `Format Document` can also normalize `<<` and call spacing.
- Snippets cover `method`, `exemplar`, `pragma` (with classify_level/usage choices), `encoding`, and a dated file header.
- `gis_aliases` stanzas show **Start Smallworld Session**. Folding, local rename, compile current line, and extra linter checks are included.
- `.msg` files get syntax highlighting, Outline (`Ctrl+Shift+O`), duplicate-key diagnostics, and cross-links from `message(:key)` in Magik source.
- Call Hierarchy (`Shift+Alt+H`) and **Magik: Show Call Graph** walk callers and callees. **Magik: Find Call Path Between Two Methods** finds a shortest hop sequence. CodeGraphy remains optional.

## Quick start

```bash
npm ci
npm run compile
npm run package
code --install-extension vscode-magik-smallworld-1.4.0.vsix
```

```json
{
  "magik.smallworldGis": "C:/gis/core",
  "magik.defaultSessionProfile": "gis-closed",
  "magik.sessionProfiles": [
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
  ]
}
```

Without a Smallworld install, point a custom profile at `scripts/mock-magik.js`.

## Documentation

- [Português (BR) — dia a dia e referência](docs/README.pt-BR.md)
- [English — everyday use and full reference](docs/README.en.md)
- [Presentation site](docs/index.html)
- [Getting started](docs/GETTING_STARTED.md)
- [Emacs migration](docs/EMACS_MIGRATION.md)
- [Debugging](docs/DEBUGGING.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Publishing](docs/PUBLISHING.md)

## License

MIT. See [LICENSE](LICENSE).
