import { describe, expect, it } from "vitest";
import { buildSessionCommand, describeLaunchCommand } from "../src/sessions/commandBuilder";

describe("session command construction", () => {
  it("builds a closed-image runalias command from gis_aliases", () => {
    const launch = buildSessionCommand(
      {
        name: "cambridge-closed",
        kind: "alias",
        imageType: "closed",
        aliasName: "cambridge_db",
        aliasFile: "C:/gis/config/gis_aliases",
        smallworldGis: "C:/gis",
        environmentBat: "C:/gis/config/environment.bat",
        executable: "runalias",
        cli: true,
      },
      { platform: "win32", env: {} },
    );
    expect(launch.command.replace(/\\/g, "/")).toContain("C:/gis/bin/x86/runalias.exe");
    expect(launch.args).toEqual(["-a", "C:/gis/config/gis_aliases", "-e", "C:/gis/config/environment.bat", "cambridge_db", "-cli"]);
    expect(launch.env.SMALLWORLD_GIS).toBe("C:/gis");
  });

  it("appends _open for open images when the alias does not already say open", () => {
    const launch = buildSessionCommand(
      {
        name: "dev-open",
        kind: "alias",
        imageType: "open",
        aliasName: "cambridge_db",
        executable: "runalias",
        smallworldGis: "/opt/gis",
      },
      { platform: "linux", env: {} },
    );
    expect(launch.args).toContain("cambridge_db_open");
  });

  it("launches sw_magik_win32 and motif executables", () => {
    const win = buildSessionCommand(
      { name: "magik", kind: "executable", executable: "sw_magik_win32", smallworldGis: "C:/gis" },
      { platform: "win32", env: {} },
    );
    expect(win.command.replace(/\\/g, "/")).toContain("sw_magik_win32.exe");

    const motif = buildSessionCommand(
      { name: "motif", kind: "executable", executable: "sw_magik_motif", smallworldGis: "/opt/gis" },
      { platform: "linux", env: {} },
    );
    expect(motif.command.replace(/\\/g, "/")).toContain("sw_magik_motif");
  });

  it("wraps custom Windows batch launchers and preserves cwd/env", () => {
    const launch = buildSessionCommand(
      {
        name: "poweron-dev",
        kind: "custom",
        launcher: "D:/launchers/start_poweron_dev.bat",
        args: ["-cli"],
        cwd: "D:/launchers",
        env: { SW_GIS_ALIAS_FILE: "D:/launchers/gis_aliases" },
      },
      { platform: "win32", env: { PATH: "C:/Windows" } },
    );
    expect(launch.command).toBe("cmd.exe");
    expect(launch.args).toEqual(["/d", "/s", "/c", "D:/launchers/start_poweron_dev.bat", "-cli"]);
    expect(launch.cwd).toBe("D:/launchers");
    expect(launch.env.SW_GIS_ALIAS_FILE).toBe("D:/launchers/gis_aliases");
    expect(describeLaunchCommand(launch)).toContain("start_poweron_dev.bat");
  });

  it("wraps PowerShell and shell launchers", () => {
    const ps = buildSessionCommand({ name: "ps", kind: "custom", launcher: "C:/launchers/start.ps1" }, { platform: "win32", env: {} });
    expect(ps.command).toBe("powershell.exe");
    const sh = buildSessionCommand({ name: "sh", kind: "custom", launcher: "/opt/launchers/start.sh" }, { platform: "linux", env: {} });
    expect(sh.command).toBe("bash");
  });
});
