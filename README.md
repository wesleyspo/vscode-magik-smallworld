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
| Compile a method into the live image | `F2 b` or `Ctrl+Enter` |
| Compile a selection / load a file | `F2 r` / `F2 l` |
| Open Class Browser / Method Finder | `F3 F3` |
| Jump to the method source | `F2 j` |
| Focus the Magik terminal | `F2 g` |
| Show a traceback | `F2 d` |

Start with [docs/README.pt-BR.md](docs/README.pt-BR.md) or [docs/README.en.md](docs/README.en.md). Both guides put daily analyst tasks first, then the full command reference.

## Feature showcase

| Area | What you get |
| --- | --- |
| Sessions | Open/closed images, `gis_aliases`, `runalias` / `gis` / `sw_magik_*`, custom `.bat` launchers, `envScript` chaining |
| Transmit | Method/block, buffer, region, `load_file`, module reload, apropos, trace, traceback |
| Class Browser | `F3 F3` Method Finder, workspace index, optional live `method_finder`, `F2 j` jump |
| Editor | CodeLens, quick fixes, formatter, diagnostics, hover, completion, type hierarchy |
| Debug | `type: "magik"` launch/attach, breakpoints, Debug Console, `!traceback!` stacks |

## Workflow

```mermaid
flowchart LR
  Editor[Magik editor] -->|F2 b / F2 r / F2 l| Session[Live Magik session]
  Editor -->|F3 F3| Browser[Class Browser / Method Finder]
  Browser -->|F2 j| Editor
  Session -->|F2 d traceback| Editor
  Session -->|Debug Console| Editor
```

## Emacs → VS Code cheat sheet

| Smallworld Emacs | VS Code |
| --- | --- |
| `F2 b` transmit method/block | `F2 b` |
| `F2 F2` / buffer transmit | `F2 F2` or `F2 Shift+B` |
| `F2 r` transmit region | `F2 r` |
| `F2 l` load file | `F2 l` |
| `F3 F3` Class Browser | `F3 F3` |
| `F3 j` / jump to source | `F2 j` |
| Switch to GIS buffer | `F2 g` |
| Traceback | `F2 d` |
| Trace method | `F2 t` |
| `F2 z` legacy Method Finder | `F2 z` (secondary) |

## Quick start

```bash
npm ci
npm run compile
npm run package
code --install-extension vscode-magik-smallworld-1.1.0.vsix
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
