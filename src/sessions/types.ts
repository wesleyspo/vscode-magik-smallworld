export type SessionKind = "alias" | "executable" | "custom";
export type ImageType = "open" | "closed";
export type MagikExecutable = "runalias" | "gis" | "sw_magik_win32" | "sw_magik_motif" | "custom";
export type SessionStatus = "starting" | "idle" | "busy" | "stopped" | "error";

export interface SessionProfile {
  name: string;
  kind?: SessionKind;
  imageType?: ImageType;
  aliasName?: string;
  aliasFile?: string;
  smallworldGis?: string;
  environmentBat?: string;
  envScript?: string;
  executable?: MagikExecutable;
  cli?: boolean;
  extraArgs?: string[];
  launcher?: string;
  command?: string;
  args?: string[];
  cwd?: string;
  env?: Record<string, string>;
}

export interface LaunchCommand {
  command: string;
  args: string[];
  cwd?: string;
  env: Record<string, string>;
  windowsVerbatimArguments?: boolean;
}

export interface SessionRecord {
  id: string;
  name: string;
  profile: SessionProfile;
  status: SessionStatus;
  startedAt: number;
  history: string[];
  lastPrompt?: string;
}
