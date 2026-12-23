import * as vscode from "vscode";
import type { SessionProfile } from "./sessions/types";

export interface MagikConfig {
  smallworldGis: string;
  productPaths: string[];
  sessionProfiles: SessionProfile[];
  defaultSessionProfile: string;
  emacsKeybindingsEnabled: boolean;
  indentSize: number;
  insertSpaces: boolean;
  dollarOnOwnLine: boolean;
  trimTrailingWhitespace: boolean;
  insertFinalNewline: boolean;
  formatOperators: boolean;
  autoUnderscoreKeywords: boolean;
  missingDollar: boolean;
  missingPragma: boolean;
  methodFinderMode: "auto" | "workspace" | "live";
  methodFinderHost: string;
  methodFinderPort: number;
  methodFinderMaxResults: number;
  promptPattern: string;
  historySize: number;
  indexExclude: string[];
  callGraphDepth: number;
  codegraphyEnabled: "auto" | "on" | "off";
  codegraphyCliPath: string;
  codegraphyGraphFile: string;
}

export function readConfig(): MagikConfig {
  const config = vscode.workspace.getConfiguration("magik");
  return {
    smallworldGis: config.get<string>("smallworldGis", ""),
    productPaths: config.get<string[]>("productPaths", []),
    sessionProfiles: config.get<SessionProfile[]>("sessionProfiles", []),
    defaultSessionProfile: config.get<string>("defaultSessionProfile", ""),
    emacsKeybindingsEnabled: config.get<boolean>("emacsKeybindings.enabled", false),
    indentSize: config.get<number>("formatting.indentWidth", config.get<number>("format.indentSize", 4)),
    insertSpaces: config.get<string>("formatting.indentChar", config.get<boolean>("format.insertSpaces", true) ? "space" : "tab") !== "tab",
    dollarOnOwnLine: config.get<boolean>("format.dollarOnOwnLine", false),
    trimTrailingWhitespace: config.get<boolean>("formatting.trimTrailingWhitespace", true),
    insertFinalNewline: config.get<boolean>("formatting.insertFinalNewline", true),
    formatOperators: config.get<boolean>("formatting.formatOperators", true),
    autoUnderscoreKeywords: config.get<boolean>("formatting.autoUnderscoreKeywords", true),
    missingDollar: config.get<boolean>("diagnostics.missingDollar", true),
    missingPragma: config.get<boolean>("diagnostics.missingPragma", true),
    methodFinderMode: config.get<"auto" | "workspace" | "live">("methodFinder.mode", "auto"),
    methodFinderHost: config.get<string>("methodFinder.host", "127.0.0.1"),
    methodFinderPort: config.get<number>("methodFinder.port", 0),
    methodFinderMaxResults: config.get<number>("methodFinder.maxResults", 200),
    promptPattern: config.get<string>("session.promptPattern", "Magik(?:SF)?>\\s*$"),
    historySize: config.get<number>("session.historySize", 200),
    indexExclude: config.get<string[]>("index.exclude", ["**/node_modules/**", "**/.git/**"]),
    callGraphDepth: config.get<number>("callGraph.depth", 3),
    codegraphyEnabled: config.get<"auto" | "on" | "off">("codegraphy.enabled", "auto"),
    codegraphyCliPath: config.get<string>("codegraphy.cliPath", "codegraphy"),
    codegraphyGraphFile: config.get<string>("codegraphy.graphFile", ""),
  };
}
