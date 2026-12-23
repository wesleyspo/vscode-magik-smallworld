# Debugging and Live Compilation

## Transmit and compile

Magik sessions compile methods as they are loaded. From a `.magik` editor:

1. Start or attach a session.
2. Place the cursor in a method and press `Ctrl+Alt+Enter` or `Ctrl+Enter`.
3. The extension sends the enclosing `_pragma` + `_method` … `_endmethod` (or exemplar / `_block`) and ensures a `$` terminator.
4. Watch the Magik terminal for compiler messages.

Other transmit commands:

- `Ctrl+Alt+R` — selection / region
- `Ctrl+Alt+L` — `load_file("<path>")$`
- `Ctrl+Alt+U` — reload the nearest `module.def`
- `Ctrl+Alt+D` — `!traceback!$`
- `Ctrl+Alt+T` — trace / untrace the method at the cursor
- `Ctrl+Alt+A` — apropos in the live session
- `Ctrl+Alt+G` — focus the Magik terminal

## Debug adapter

The extension contributes debugger type `magik`.

### Launch

```json
{
  "type": "magik",
  "request": "launch",
  "name": "Launch Magik Session",
  "profile": "gis-closed",
  "stopOnEntry": false
}
```

### Attach

```json
{
  "type": "magik",
  "request": "attach",
  "name": "Attach to Active Magik Session"
}
```

Attach uses the active Sessions view entry. Launch starts the named `magik.sessionProfiles` entry.

## Breakpoints, stack, and evaluation

- Breakpoints are stored per source file and announced to the live session.
- **Pause** interrupts the session.
- **Continue** returns control to the Magik prompt.
- **Step** sends a debugger step command to the session.
- The Debug Console evaluates expressions against the live session and waits for the next `Magik>` / `MagikSF>` prompt.
- Stack frames are parsed from `!traceback!` output (Smallworld 4.x numbered frames and Smallworld 5.x `file:line` frames).

## Tracebacks

`Magik: Show Traceback` (`Ctrl+Alt+D`) transmits `!traceback!$`. Enable numbered frames in the session with:

```magik
!snapshot_traceback?! << _true
$
```

Use the parsed stack to jump back to Magik source when file and line information is present.
