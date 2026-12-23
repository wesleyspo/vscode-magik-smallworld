import * as path from "node:path";
import * as vscode from "vscode";
import { detectTransmitChunk } from "../language/blockDetector";
import { findNearestModuleDef } from "../indexer/defFileParser";
import type { WorkspaceIndexer } from "../indexer/workspaceIndexer";
import type { SessionManager } from "./sessionManager";

export class MagikTransmitter {
  constructor(
    private readonly sessions: SessionManager,
    private readonly indexer: WorkspaceIndexer,
  ) {}

  transmitMethod(): void {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      return;
    }
    const selection = editor.selection;
    const selected = selection.isEmpty ? undefined : editor.document.getText(selection);
    const chunk = detectTransmitChunk(editor.document.getText(), selection.active.line + 1, selected);
    this.sessions.transmit(chunk.text);
    this.sessions.focus();
  }

  transmitRegion(): void {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      return;
    }
    const text = editor.selection.isEmpty ? editor.document.lineAt(editor.selection.active.line).text : editor.document.getText(editor.selection);
    this.sessions.transmit(text.trim().endsWith("$") ? `${text}\n` : `${text}$\n`);
    this.sessions.focus();
  }

  transmitLine(): void {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      return;
    }
    const text = editor.document.lineAt(editor.selection.active.line).text;
    this.sessions.transmit(text.trim().endsWith("$") ? `${text}\n` : `${text}$\n`);
    this.sessions.focus();
  }

  transmitBuffer(): void {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      return;
    }
    this.sessions.transmit(editor.document.getText());
    this.sessions.focus();
  }

  loadFile(): void {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      return;
    }
    const filePath = editor.document.uri.fsPath.replace(/\\/g, "/");
    this.sessions.transmit(`load_file("${filePath}")$\n`);
    this.sessions.focus();
  }

  loadModule(): void {
    const editor = vscode.window.activeTextEditor;
    const filePath = editor?.document.uri.fsPath;
    if (!filePath) {
      return;
    }
    const moduleDef = findNearestModuleDef(filePath, this.indexer.getSnapshot().modules);
    if (!moduleDef) {
      void vscode.window.showWarningMessage("No module.def found above the current file.");
      return;
    }
    this.sessions.transmit(`sw_module_manager.load_module(:${moduleDef.name})$\n`);
    this.sessions.focus();
  }

  inspectSymbol(): void {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      return;
    }
    const range = editor.document.getWordRangeAtPosition(editor.selection.active, /[:|]?[A-Za-z_!][\w!?|:]*/);
    const symbol = range ? editor.document.getText(range) : "";
    if (!symbol) {
      return;
    }
    this.sessions.transmit(`${symbol}$\n`);
    this.sessions.focus();
  }

  showTraceback(): void {
    this.sessions.transmit("!traceback!$\n");
    this.sessions.focus();
  }

  toggleTrace(): void {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      return;
    }
    const chunk = detectTransmitChunk(editor.document.getText(), editor.selection.active.line + 1);
    const match = /_method\s+([A-Za-z_!][\w!?]*)\.([A-Za-z_!][\w!?]*)/.exec(chunk.text);
    if (!match) {
      void vscode.window.showWarningMessage("Place the cursor inside a method to trace it.");
      return;
    }
    this.sessions.transmit(
      `_if ${match[1]}.method(:${match[2]}).trace? _then ${match[1]}.method(:${match[2]}).untrace() _else ${match[1]}.method(:${match[2]}).trace() _endif$\n`,
    );
    this.sessions.focus();
  }

  apropos(symbol?: string): void {
    const editor = vscode.window.activeTextEditor;
    const range = editor?.document.getWordRangeAtPosition(editor.selection.active, /[:|]?[A-Za-z_!][\w!?|:]*/);
    const word = symbol ?? (range && editor ? editor.document.getText(range) : "");
    this.sessions.transmit(`apropos("${word}")$\n`);
    this.sessions.focus();
  }

  sendPreset(command: string): void {
    this.sessions.transmit(command.endsWith("\n") ? command : `${command}\n`);
    this.sessions.focus();
  }

  reloadModifiedModules(): void {
    this.sessions.transmit("sw_module_manager.reload_modified_modules()$\n");
    this.sessions.focus();
  }

  traceMethod(enable: boolean): void {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      return;
    }
    const chunk = detectTransmitChunk(editor.document.getText(), editor.selection.active.line + 1);
    const match = /_method\s+([A-Za-z_!][\w!?]*)\.([A-Za-z_!][\w!?]*)/.exec(chunk.text);
    if (!match) {
      void vscode.window.showWarningMessage("Place the cursor inside a method to trace it.");
      return;
    }
    const command = enable ? "trace" : "untrace";
    this.sessions.transmit(`${match[1]}.method(:${match[2]}).${command}()$\n`);
    this.sessions.focus();
  }

  currentModuleName(): string | undefined {
    const filePath = vscode.window.activeTextEditor?.document.uri.fsPath;
    if (!filePath) {
      return undefined;
    }
    return findNearestModuleDef(filePath, this.indexer.getSnapshot().modules)?.name ?? path.basename(path.dirname(filePath));
  }
}
