import { describe, expect, it } from "vitest";
import { buildSessionCommand, describeLaunchCommand } from "../src/sessions/commandBuilder";

describe("session command construction", () => {
  it("builds a closed-image runalias command from gis_aliases", () => {
    const launch = buildSessionCommand(
      {
        name: "gis-closed",
        kind: "alias",
        imageType: "closed",
        aliasName: "gis_image",
        aliasFile: "C:/gis/config/gis_aliases",
        smallworldGis: "C:/gis",
        environmentBat: "C:/gis/config/environment.bat",
        executable: "runalias",
        cli: true,
      },
      { platform: "win32", env: {} },
    );
    expect(launch.command.replace(/\\/g, "/")).toContain("C:/gis/bin/x86/runalias.exe");
    expect(launch.args).toEqual(["-a", "C:/gis/config/gis_aliases", "-e", "C:/gis/config/environment.bat", "gis_image", "-cli"]);
    expect(launch.env.SMALLWORLD_GIS).toBe("C:/gis");
  });

  it("appends _open for open images when the alias does not already say open", () => {
    const launch = buildSessionCommand(
      {
        name: "dev-open",
        kind: "alias",
        imageType: "open",
        aliasName: "gis_image",
        executable: "runalias",
        smallworldGis: "/opt/gis",
      },
      { platform: "linux", env: {} },
    );
    expect(launch.args).toContain("gis_image_open");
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
        name: "app-dev",
        kind: "custom",
        launcher: "C:/gis/launchers/start_app_dev.bat",
        args: ["-cli"],
        cwd: "C:/gis/launchers",
        env: { SW_GIS_ALIAS_FILE: "C:/gis/launchers/gis_aliases" },
      },
      { platform: "win32", env: { PATH: "C:/Windows" } },
    );
    expect(launch.command).toBe("cmd.exe");
    expect(launch.args).toEqual(["/d", "/s", "/c", "C:/gis/launchers/start_app_dev.bat", "-cli"]);
    expect(launch.cwd).toBe("C:/gis/launchers");
    expect(launch.env.SW_GIS_ALIAS_FILE).toBe("C:/gis/launchers/gis_aliases");
    expect(describeLaunchCommand(launch)).toContain("start_app_dev.bat");
  });

  it("chains envScript before the Smallworld launcher in the same shell", () => {
    const launch = buildSessionCommand(
      {
        name: "gis-closed",
        kind: "alias",
        aliasName: "gis_image",
        smallworldGis: "C:/gis",
        executable: "runalias",
        envScript: "C:/gis/config/environment.bat",
        cli: true,
      },
      { platform: "win32", env: {} },
    );
    expect(launch.command).toBe("cmd.exe");
    expect(launch.args[0]).toBe("/d");
    expect(launch.args[3]).toContain("call C:/gis/config/environment.bat &&");
    expect(launch.args[3]).toContain("runalias.exe");
    expect(launch.args[3]).toContain("gis_image");
  });

  it("wraps PowerShell and shell launchers", () => {
    const ps = buildSessionCommand({ name: "ps", kind: "custom", launcher: "C:/gis/launchers/start.ps1" }, { platform: "win32", env: {} });
    expect(ps.command).toBe("powershell.exe");
    const sh = buildSessionCommand({ name: "sh", kind: "custom", launcher: "/opt/gis/launchers/start.sh" }, { platform: "linux", env: {} });
    expect(sh.command).toBe("bash");
  });
});
