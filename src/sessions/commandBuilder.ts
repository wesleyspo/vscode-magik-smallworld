import * as path from "node:path";
import type { LaunchCommand, SessionProfile } from "./types";

export interface CommandBuilderOptions {
  platform?: NodeJS.Platform;
  defaultSmallworldGis?: string;
  env?: NodeJS.ProcessEnv;
}

function isWindows(platform: NodeJS.Platform): boolean {
  return platform === "win32";
}

function joinGis(gisRoot: string, ...parts: string[]): string {
  return path.join(gisRoot, ...parts);
}

function resolveAliasName(profile: SessionProfile): string {
  const alias = profile.aliasName ?? "";
  const imageType = profile.imageType ?? "closed";
  if (!alias) {
    return alias;
  }
  if (imageType === "open" && !/_open$/i.test(alias) && !alias.toLowerCase().includes("open")) {
    return `${alias}_open`;
  }
  return alias;
}

function resolveExecutable(profile: SessionProfile, gisRoot: string, platform: NodeJS.Platform): string {
  const executable = profile.executable ?? "runalias";
  if (executable === "custom" && profile.command) {
    return profile.command;
  }
  if (!gisRoot) {
    if (executable === "gis") {
      return isWindows(platform) ? "gis.exe" : "gis";
    }
    if (executable === "sw_magik_win32") {
      return "sw_magik_win32.exe";
    }
    if (executable === "sw_magik_motif") {
      return "sw_magik_motif";
    }
    return isWindows(platform) ? "runalias.exe" : "runalias";
  }
  if (executable === "gis") {
    return isWindows(platform) ? joinGis(gisRoot, "bin", "x86", "gis.exe") : joinGis(gisRoot, "bin", "gis");
  }
  if (executable === "sw_magik_win32") {
    return joinGis(gisRoot, "bin", "x86", "sw_magik_win32.exe");
  }
  if (executable === "sw_magik_motif") {
    return joinGis(gisRoot, "bin", "sw_magik_motif");
  }
  return isWindows(platform) ? joinGis(gisRoot, "bin", "x86", "runalias.exe") : joinGis(gisRoot, "bin", "runalias");
}

function wrapLauncher(launcher: string, args: string[], platform: NodeJS.Platform): { command: string; args: string[] } {
  const lower = launcher.toLowerCase();
  if (lower.endsWith(".bat") || lower.endsWith(".cmd")) {
    return { command: isWindows(platform) ? "cmd.exe" : "cmd.exe", args: ["/d", "/s", "/c", launcher, ...args] };
  }
  if (lower.endsWith(".ps1")) {
    return { command: isWindows(platform) ? "powershell.exe" : "pwsh", args: ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", launcher, ...args] };
  }
  if (lower.endsWith(".sh")) {
    return { command: "bash", args: [launcher, ...args] };
  }
  return { command: launcher, args };
}

function quoteArg(value: string): string {
  return /\s/.test(value) ? `"${value}"` : value;
}

function chainEnvScript(envScript: string, launch: LaunchCommand, platform: NodeJS.Platform): LaunchCommand {
  const lower = envScript.toLowerCase();
  const inner = [launch.command, ...launch.args].map(quoteArg).join(" ");
  if (lower.endsWith(".ps1")) {
    return {
      ...launch,
      command: isWindows(platform) ? "powershell.exe" : "pwsh",
      args: ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", `& '${envScript}'; ${inner}`],
    };
  }
  if (lower.endsWith(".sh")) {
    return {
      ...launch,
      command: "bash",
      args: ["-lc", `source ${quoteArg(envScript)} && ${inner}`],
    };
  }
  return {
    ...launch,
    command: "cmd.exe",
    args: ["/d", "/s", "/c", `call ${quoteArg(envScript)} && ${inner}`],
  };
}

/**
 * Build the process command for a Magik session profile.
 * Pure function: unit tests cover open/closed images, gis_aliases, and custom launchers.
 */
export function buildSessionCommand(profile: SessionProfile, options: CommandBuilderOptions = {}): LaunchCommand {
  const platform = options.platform ?? process.platform;
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(options.env ?? process.env)) {
    if (typeof value === "string") {
      env[key] = value;
    }
  }
  Object.assign(env, profile.env ?? {});

  const gisRoot = profile.smallworldGis || options.defaultSmallworldGis || env.SMALLWORLD_GIS || "";
  if (gisRoot) {
    env.SMALLWORLD_GIS = gisRoot;
  }

  const kind = profile.kind ?? (profile.launcher || profile.command ? "custom" : "alias");

  let launch: LaunchCommand;

  if (kind === "custom" || profile.launcher) {
    const launcher = profile.launcher ?? profile.command ?? "";
    const wrapped = wrapLauncher(launcher, profile.args ?? [], platform);
    launch = {
      command: wrapped.command,
      args: wrapped.args,
      cwd: profile.cwd,
      env,
    };
  } else {
    const command = resolveExecutable(profile, gisRoot, platform);
    const args: string[] = [];
    const executable = profile.executable ?? "runalias";

    if (executable === "runalias" || executable === "gis") {
      if (profile.aliasFile) {
        args.push("-a", profile.aliasFile);
      }
      if (profile.environmentBat && executable === "runalias") {
        args.push("-e", profile.environmentBat);
      }
      const aliasName = resolveAliasName(profile);
      if (aliasName) {
        args.push(aliasName);
      }
      if (profile.cli !== false) {
        args.push("-cli");
      }
    } else if (profile.aliasName) {
      args.push(profile.aliasName);
    }

    args.push(...(profile.extraArgs ?? []), ...(profile.args ?? []));

    launch = {
      command,
      args,
      cwd: profile.cwd,
      env,
    };
  }

  if (profile.envScript) {
    return chainEnvScript(profile.envScript, launch, platform);
  }
  return launch;
}

export function describeLaunchCommand(launch: LaunchCommand): string {
  return [launch.command, ...launch.args].map((part) => (/\s/.test(part) ? `"${part}"` : part)).join(" ");
}
