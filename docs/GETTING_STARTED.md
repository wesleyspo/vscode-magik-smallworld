# Getting Started

This guide covers Smallworld paths, `gis_aliases`, open and closed images, and custom enterprise launchers.

## 1. Install the extension

Install the VSIX or search for **Magik Smallworld** in the Extensions view. Open a `.magik` file to confirm syntax highlighting.

Historic Magik trees often use ISO-8859-1. Set `files.encoding` for `[magik]` if your sources are not UTF-8.

## 2. Point the extension at Smallworld

```json
{
  "magik.smallworldGis": "C:/Smallworld/core",
  "magik.productPaths": ["C:/Smallworld/cambridge_db", "D:/customer_products"]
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
      "name": "cambridge-closed",
      "kind": "alias",
      "imageType": "closed",
      "aliasName": "cambridge_db",
      "aliasFile": "C:/Smallworld/cambridge_db/config/gis_aliases",
      "environmentBat": "C:/Smallworld/cambridge_db/config/environment.bat",
      "executable": "runalias",
      "cli": true
    }
  ]
}
```

The extension builds:

```text
runalias.exe -a <aliasFile> -e <environmentBat> cambridge_db -cli
```

### Open image

Set `"imageType": "open"`. If the alias name does not already contain `open`, the extension appends `_open` (`cambridge_db` → `cambridge_db_open`).

### Custom `.bat` launcher

Enterprise folders often wrap environment setup and image selection:

```json
{
  "name": "poweron-dev",
  "kind": "custom",
  "launcher": "D:/launchers/start_poweron_dev.bat",
  "cwd": "D:/launchers",
  "args": ["-cli"],
  "env": {
    "SW_GIS_ALIAS_FILE": "D:/launchers/gis_aliases"
  }
}
```

Supported launchers: `.bat`, `.cmd`, `.ps1`, `.sh`. Working directory and environment variables are passed through to the child process.

## 4. Start a session

1. Open the Magik Activity Bar.
2. Click **Start Session** or press `F2 g`.
3. The Sessions view and status bar show the active session.
4. Transmit code with `Ctrl+Enter` or `F2 b`.

## 5. Try the mock session

Without Smallworld installed, add:

```json
{
  "name": "mock",
  "kind": "custom",
  "command": "node",
  "args": ["<extension>/scripts/mock-magik.js"]
}
```

The mock prompt is `MagikSF>` and understands `load_file`, `!traceback!`, and `method_finder` queries.
