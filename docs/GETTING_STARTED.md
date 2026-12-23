# Getting Started

This guide covers GIS paths, `gis_aliases`, open and closed images, `envScript`, and custom launchers. All examples use generic paths.

## 1. Install the extension

Install the VSIX or search for **Magik Smallworld** in the Extensions view. Open a `.magik` file to confirm syntax highlighting.

Historic Magik trees often use ISO-8859-1. Set `files.encoding` for `[magik]` if your sources are not UTF-8.

## 2. Point the extension at the GIS product

```json
{
  "magik.smallworldGis": "C:/gis/core",
  "magik.productPaths": ["C:/gis/products/network", "C:/gis/products/custom"]
}
```

`SMALLWORLD_GIS` is used to locate:

| Binary | Typical location |
| --- | --- |
| `runalias.exe` | `%SMALLWORLD_GIS%/bin/x86/runalias.exe` |
| `gis.exe` | `%SMALLWORLD_GIS%/bin/x86/gis.exe` |
| `sw_magik_win32.exe` | `%SMALLWORLD_GIS%/bin/x86/sw_magik_win32.exe` |
| `sw_magik_motif` | `$SMALLWORLD_GIS/bin/sw_magik_motif` |

## 3. Configure session profiles

### Closed image via gis_aliases

```json
{
  "magik.sessionProfiles": [
    {
      "name": "gis-closed",
      "kind": "alias",
      "imageType": "closed",
      "aliasName": "gis_image",
      "aliasFile": "C:/gis/config/gis_aliases",
      "environmentBat": "C:/gis/config/environment.bat",
      "envScript": "C:/gis/config/environment.bat",
      "executable": "runalias",
      "cli": true
    }
  ]
}
```

Without `envScript`, the extension builds:

```text
runalias.exe -a <aliasFile> -e <environmentBat> gis_image -cli
```

With `envScript`, the same shell first runs `call environment.bat`, then the launcher, so process environment variables are inherited.

### Open image

Set `"imageType": "open"`. If the alias name does not already contain `open`, the extension appends `_open` (`gis_image` → `gis_image_open`).

### Custom `.bat` launcher

```json
{
  "name": "app-dev",
  "kind": "custom",
  "launcher": "C:/gis/launchers/start_app_dev.bat",
  "envScript": "C:/gis/config/environment.bat",
  "cwd": "C:/gis/launchers",
  "args": ["-cli"]
}
```

Supported launchers: `.bat`, `.cmd`, `.ps1`, `.sh`.

## 4. Start a session

1. Open the Magik Activity Bar.
2. Click **Start Session**.
3. Press `Ctrl+Alt+G` to focus the Magik terminal.
4. Transmit code with `Ctrl+Alt+Enter`.
5. Open the Class Browser with `Ctrl+Alt+M`.

Emacs chords are optional: set `magik.emacsKeybindings.enabled` to `true` if you want `F2 b` and `F3 F3`.

## 5. Try the mock session

Without a GIS install, add:

```json
{
  "name": "mock",
  "kind": "custom",
  "command": "node",
  "args": ["<extension>/scripts/mock-magik.js"]
}
```

The mock prompt is `MagikSF>` and understands `load_file`, `!traceback!`, and `method_finder` queries.
