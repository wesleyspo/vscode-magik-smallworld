# Magik Smallworld for Visual Studio Code

Production-grade GE Smallworld Magik extension that recreates and modernizes the classic Emacs workflow (`magik-mode`, `gis-mode`, `cb-mode` / `method_finder`): live GIS sessions, real-time method compilation, Method Finder, debugging, class browsing, formatting, and navigation.

Portuguese documentation: [docs/README.pt-BR.md](docs/README.pt-BR.md)

## Feature matrix

| Area | What you get |
| --- | --- |
| Sessions | Activity Bar **Sessions** view, status bar, open/closed images, `gis_aliases`, `runalias` / `gis` / `sw_magik_*`, custom `.bat` `.cmd` `.ps1` `.sh` launchers |
| Terminal | Pseudoterminal with stdin/stdout/stderr, `MagikSF>` / `Magik>` prompt detection, history, idle/busy status |
| Transmit | Current method/exemplar/block, region, buffer, `load_file`, module reload, interrupt, inspect, traceback, trace/untrace |
| Method Finder | `F2 z` QuickPick + panel, workspace indexer, optional live `method_finder`, Class Browser flags (`*b`, `*loc`, `*dp`) |
| Language | TextMate grammar, formatter, diagnostics, go to definition, references, hover, completion, snippets, document/workspace symbols, type hierarchy |
| Debug | `type: "magik"` launch/attach adapter, breakpoints, Debug Console evaluation, `!traceback!` stack parsing |
| Docs | Getting started, Emacs migration, debugging, architecture, publishing, Brazilian Portuguese README |

## Quick start

```bash
npm ci
npm run compile
```

Press `F5` to launch an Extension Development Host, or package a VSIX:

```bash
npm run package
code --install-extension vscode-magik-smallworld-1.0.0.vsix
```

Configure Smallworld and a session profile (see [docs/GETTING_STARTED.md](docs/GETTING_STARTED.md)):

```json
{
  "magik.smallworldGis": "C:/Smallworld/core",
  "magik.defaultSessionProfile": "cambridge-closed",
  "magik.sessionProfiles": [
    {
      "name": "cambridge-closed",
      "kind": "alias",
      "imageType": "closed",
      "aliasName": "cambridge_db",
      "aliasFile": "C:/Smallworld/cambridge_db/config/gis_aliases",
      "executable": "runalias",
      "cli": true
    },
    {
      "name": "poweron-dev",
      "kind": "custom",
      "launcher": "D:/launchers/start_poweron_dev.bat",
      "cwd": "D:/launchers"
    }
  ]
}
```

Without Smallworld, point a custom profile at `scripts/mock-magik.js`.

## Keybindings

Emacs chords are enabled by default (`magik.emacsKeybindings.enabled`).

| Key | Action |
| --- | --- |
| `Ctrl+Enter` / `F2 b` | Transmit current method / exemplar / block |
| `F2 r` | Transmit selection / region |
| `F2 l` | Load current file (`load_file`) |
| `F2 z` | Method Finder |
| `F2 g` | Start Magik session |
| `F2 m` | Load / reload module |
| `F2 t` | Transmit buffer |
| `F2 i` | Interrupt session |
| `F2 k` | Show traceback |
| `F2 ↑` / `F2 ↓` | Previous / next method |

See [docs/EMACS_MIGRATION.md](docs/EMACS_MIGRATION.md) for the full Emacs mapping.

## Configuration

| Setting | Purpose |
| --- | --- |
| `magik.smallworldGis` | `SMALLWORLD_GIS` product root |
| `magik.productPaths` | Extra product trees to index |
| `magik.sessionProfiles` | Named launch profiles |
| `magik.defaultSessionProfile` | Profile used by Start Session |
| `magik.emacsKeybindings.enabled` | Toggle `F2` chords |
| `magik.format.*` | Indent size, spaces/tabs, `$` placement |
| `magik.diagnostics.*` | Missing `$` and missing `_pragma` |
| `magik.methodFinder.*` | Workspace / live / auto, host, port, result cap |
| `magik.session.promptPattern` | Prompt detection regex |
| `magik.index.exclude` | Indexer exclude globs |

## Development

```bash
npm ci
npm run compile
npm run lint
npm test
npm run package
```

Unit tests cover the parser/indexer, formatter, diagnostics, Method Finder filters, session command construction, and traceback parsing.

## Documentation

- [Getting started](docs/GETTING_STARTED.md)
- [Emacs migration](docs/EMACS_MIGRATION.md)
- [Debugging](docs/DEBUGGING.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Publishing](docs/PUBLISHING.md)
- [Português (Brasil)](docs/README.pt-BR.md)

## License

MIT. See [LICENSE](LICENSE).
