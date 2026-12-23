import * as vscode from "vscode";
import type { SessionManager } from "../sessions/sessionManager";
import type { SessionRecord } from "../sessions/types";

export class SessionsTreeProvider implements vscode.TreeDataProvider<SessionRecord> {
  private readonly emitter = new vscode.EventEmitter<SessionRecord | undefined>();
  readonly onDidChangeTreeData = this.emitter.event;

  constructor(private readonly sessions: SessionManager) {
    sessions.on("didChange", () => this.emitter.fire(undefined));
  }

  refresh(): void {
    this.emitter.fire(undefined);
  }

  getTreeItem(element: SessionRecord): vscode.TreeItem {
    const item = new vscode.TreeItem(element.name, vscode.TreeItemCollapsibleState.None);
    item.id = element.id;
    item.contextValue = "magikSession";
    item.description = `${element.status}${element.profile.imageType ? ` · ${element.profile.imageType}` : ""}`;
    item.tooltip = `${element.name} (${element.status})`;
    item.iconPath = new vscode.ThemeIcon(element.status === "idle" ? "circle-filled" : element.status === "busy" ? "sync" : "circle-outline");
    item.command = { command: "magik.selectActiveSession", title: "Select", arguments: [element.id] };
    return item;
  }

  getChildren(): SessionRecord[] {
    return this.sessions.list();
  }
}

export class MagikStatusBar {
  private readonly item: vscode.StatusBarItem;

  constructor(private readonly sessions: SessionManager) {
    this.item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
    this.item.command = "magik.selectActiveSession";
    sessions.on("didChange", () => this.refresh());
    this.refresh();
    this.item.show();
  }

  refresh(): void {
    const active = this.sessions.getActive();
    if (!active) {
      this.item.text = "$(circle-outline) Magik: no session";
      this.item.tooltip = "Start a Magik session";
      return;
    }
    this.item.text = `$(terminal) Magik: ${active.name} (${active.status})`;
    this.item.tooltip = "Select or focus the active Magik session";
  }

  dispose(): void {
    this.item.dispose();
  }
}
