import * as vscode from "vscode";
import { buildCallGraph, findShortestCallPath, resolveCallableByLabel, type CallGraphResult, type CallPathResult } from "../indexer/callGraph";
import type { CodeGraphyGraph } from "../indexer/codegraphyBridge";
import { prepareCallHierarchyTarget, type CallHierarchyTarget } from "../language/callHierarchy";
import type { WorkspaceIndexer } from "../indexer/workspaceIndexer";

export class CallGraphPanel {
  private panel: vscode.WebviewPanel | undefined;
  private current: CallHierarchyTarget | undefined;

  constructor(
    private readonly indexer: WorkspaceIndexer,
    private readonly graphProvider: () => CodeGraphyGraph | undefined,
  ) {}

  async showForEditor(depth = 3): Promise<void> {
    const target = this.targetFromEditor();
    if (!target) {
      void vscode.window.showWarningMessage("Place the cursor on a Magik method, proc, or call to show the call graph.");
      return;
    }
    this.current = target;
    this.ensurePanel();
    this.renderGraph(buildCallGraph(this.indexer, target, { depth, graph: this.graphProvider() }));
  }

  async findPath(): Promise<void> {
    const callables = this.indexer
      .getSnapshot()
      .definitions.filter((definition) => definition.kind === "method" || definition.kind === "proc")
      .map((definition) => (definition.owner ? `${definition.owner}.${definition.name}` : definition.name));
    const unique = [...new Set(callables)].sort();
    const from = await vscode.window.showQuickPick(unique, { title: "Call path: from method" });
    if (!from) {
      return;
    }
    const to = await vscode.window.showQuickPick(unique, { title: "Call path: to method" });
    if (!to) {
      return;
    }
    const result = findShortestCallPath(this.indexer, from, to, this.graphProvider());
    this.ensurePanel();
    this.renderPath(from, to, result);
  }

  private targetFromEditor(): CallHierarchyTarget | undefined {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      return undefined;
    }
    return prepareCallHierarchyTarget(
      this.indexer,
      editor.document.getText(),
      editor.document.uri.fsPath,
      editor.selection.active.line + 1,
      editor.selection.active.character + 1,
    );
  }

  private ensurePanel(): void {
    if (this.panel) {
      this.panel.reveal(vscode.ViewColumn.Beside);
      return;
    }
    this.panel = vscode.window.createWebviewPanel("magikCallGraph", "Magik Call Graph", vscode.ViewColumn.Beside, {
      enableScripts: true,
      retainContextWhenHidden: true,
    });
    this.panel.onDidDispose(() => {
      this.panel = undefined;
    });
    this.panel.webview.onDidReceiveMessage(async (message: { type?: string; filePath?: string; line?: number; depth?: number; filter?: string }) => {
      if (message.type === "open" && message.filePath) {
        const document = await vscode.workspace.openTextDocument(vscode.Uri.file(message.filePath));
        const editor = await vscode.window.showTextDocument(document);
        const line = Math.max(0, (message.line ?? 1) - 1);
        const position = new vscode.Position(line, 0);
        editor.selection = new vscode.Selection(position, position);
        editor.revealRange(new vscode.Range(position, position));
        return;
      }
      if (message.type === "refresh" && this.current) {
        this.renderGraph(
          buildCallGraph(this.indexer, this.current, {
            depth: message.depth,
            filter: message.filter,
            graph: this.graphProvider(),
          }),
        );
      }
    });
  }

  private renderGraph(graph: CallGraphResult): void {
    if (!this.panel) {
      return;
    }
    this.panel.title = `Call Graph: ${graph.root.label}`;
    this.panel.webview.html = graphHtml(graph);
  }

  private renderPath(from: string, to: string, result: CallPathResult): void {
    if (!this.panel) {
      return;
    }
    this.panel.title = `Call Path: ${from} → ${to}`;
    this.panel.webview.html = pathHtml(from, to, result);
  }
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function nodeButton(node: { label: string; filePath?: string; line?: number; direction: string }): string {
  const file = node.filePath ? escapeHtml(node.filePath) : "";
  return `<button class="node ${escapeHtml(node.direction)}" data-file="${file}" data-line="${node.line ?? 1}">${escapeHtml(node.label)}</button>`;
}

function graphHtml(graph: CallGraphResult): string {
  const incoming = graph.nodes.filter((node) => node.direction === "incoming").sort((a, b) => a.depth - b.depth || a.label.localeCompare(b.label));
  const outgoing = graph.nodes.filter((node) => node.direction === "outgoing").sort((a, b) => a.depth - b.depth || a.label.localeCompare(b.label));
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <style>
    body { font-family: var(--vscode-font-family); color: var(--vscode-foreground); background: var(--vscode-editor-background); padding: 16px; }
    h1 { font-size: 16px; margin: 0 0 12px; }
    .toolbar { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 16px; align-items: center; }
    input, select, button { background: var(--vscode-input-background); color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border, #444); padding: 4px 8px; }
    .cols { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px; }
    .col { border: 1px solid var(--vscode-panel-border, #333); border-radius: 8px; padding: 10px; min-height: 180px; }
    .col h2 { font-size: 13px; margin: 0 0 8px; opacity: 0.8; }
    .node { display: block; width: 100%; text-align: left; margin: 0 0 6px; cursor: pointer; }
    .node.root { font-weight: 700; }
    .muted { opacity: 0.7; font-size: 12px; }
  </style>
</head>
<body>
  <h1>Call Graph · ${escapeHtml(graph.root.label)}</h1>
  <div class="toolbar">
    <label>Depth <select id="depth">${[1, 2, 3, 4, 5, 6].map((value) => `<option value="${value}" ${value === graph.depth ? "selected" : ""}>${value}</option>`).join("")}</select></label>
    <input id="filter" placeholder="Filter methods" />
    <button id="apply">Apply</button>
  </div>
  <div class="cols">
    <div class="col"><h2>Upstream callers</h2>${incoming.map(nodeButton).join("") || '<p class="muted">No callers in this depth.</p>'}</div>
    <div class="col"><h2>Selected method</h2>${nodeButton(graph.root)}</div>
    <div class="col"><h2>Downstream callees</h2>${outgoing.map(nodeButton).join("") || '<p class="muted">No callees in this depth.</p>'}</div>
  </div>
  <p class="muted">Click a method to open its source. Depth is cycle-safe and limited to 6 hops.</p>
  <script>
    const vscode = acquireVsCodeApi();
    document.querySelectorAll(".node").forEach((node) => {
      node.addEventListener("click", () => {
        vscode.postMessage({ type: "open", filePath: node.getAttribute("data-file"), line: Number(node.getAttribute("data-line") || "1") });
      });
    });
    document.getElementById("apply").addEventListener("click", () => {
      vscode.postMessage({
        type: "refresh",
        depth: Number(document.getElementById("depth").value),
        filter: document.getElementById("filter").value
      });
    });
  </script>
</body>
</html>`;
}

function pathHtml(from: string, to: string, result: CallPathResult): string {
  const body = result.found
    ? result.path.map(nodeButton).join('<div class="muted">↓</div>')
    : `<p>No call path found between <code>${escapeHtml(from)}</code> and <code>${escapeHtml(to)}</code>.</p>`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <style>
    body { font-family: var(--vscode-font-family); color: var(--vscode-foreground); background: var(--vscode-editor-background); padding: 16px; }
    .node { display: block; width: 100%; text-align: left; margin: 0 0 6px; cursor: pointer; background: var(--vscode-input-background); color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border, #444); padding: 6px 8px; }
    .muted { opacity: 0.7; }
  </style>
</head>
<body>
  <h1>Shortest call path</h1>
  <p>${escapeHtml(from)} → ${escapeHtml(to)}</p>
  ${body}
  <script>
    const vscode = acquireVsCodeApi();
    document.querySelectorAll(".node").forEach((node) => {
      node.addEventListener("click", () => {
        vscode.postMessage({ type: "open", filePath: node.getAttribute("data-file"), line: Number(node.getAttribute("data-line") || "1") });
      });
    });
  </script>
</body>
</html>`;
}

export function callableLabel(indexer: WorkspaceIndexer, label: string): CallHierarchyTarget | undefined {
  return resolveCallableByLabel(indexer, label);
}
