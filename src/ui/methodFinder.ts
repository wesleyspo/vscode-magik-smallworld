import * as vscode from "vscode";
import { readConfig } from "../config";
import { LiveMethodFinderClient, parseLiveSessionHits } from "../indexer/liveMethodFinder";
import { mergeMethodFinderHits, parseMethodFinderInput, queryWorkspaceIndex } from "../indexer/methodFinderQuery";
import type { MethodFinderHit } from "../indexer/types";
import type { WorkspaceIndexer } from "../indexer/workspaceIndexer";
import type { SessionManager } from "../sessions/sessionManager";

export class MethodFinderController {
  lastHit: MethodFinderHit | undefined;

  constructor(
    private readonly indexer: WorkspaceIndexer,
    private readonly sessions: SessionManager,
  ) {}

  async search(initial?: string): Promise<void> {
    const input = await vscode.window.showInputBox({
      title: "Magik Method Finder",
      prompt: "Search methods by name, class.method, or Class Browser flags (*b *loc *dp)",
      value: initial ?? "",
    });
    if (input === undefined) {
      return;
    }
    const hits = await this.query(input);
    const picked = await vscode.window.showQuickPick(
      hits.map((hit) => ({
        label: hit.methodName ? `${hit.className}.${hit.methodName}` : hit.className,
        description: [hit.pragma?.classifyLevel, hit.moduleName, hit.source].filter(Boolean).join(" · "),
        detail: hit.docs?.join(" "),
        hit,
      })),
      { title: "Method Finder results", matchOnDescription: true, matchOnDetail: true },
    );
    if (picked) {
      this.lastHit = picked.hit;
      await openHit(picked.hit);
    }
  }

  async jumpToLastHit(): Promise<boolean> {
    if (!this.lastHit) {
      return false;
    }
    await openHit(this.lastHit);
    return true;
  }

  async openPanel(): Promise<void> {
    const panel = vscode.window.createWebviewPanel("magikMethodFinder", "Magik Method Finder", vscode.ViewColumn.Beside, { enableScripts: true });
    panel.webview.html = panelHtml();
    panel.webview.onDidReceiveMessage(async (message: { type: string; query?: string; hit?: MethodFinderHit }) => {
      if (message.type === "query" && message.query !== undefined) {
        const hits = await this.query(message.query);
        await panel.webview.postMessage({ type: "results", hits });
      }
      if (message.type === "open" && message.hit) {
        this.lastHit = message.hit;
        await openHit(message.hit);
      }
    });
  }

  async query(input: string): Promise<MethodFinderHit[]> {
    const config = readConfig();
    const parsed = parseMethodFinderInput(input);
    parsed.maxResults = config.methodFinderMaxResults;
    const workspaceHits = queryWorkspaceIndex(this.indexer, parsed);
    if (config.methodFinderMode === "workspace") {
      return workspaceHits;
    }

    const liveHits: MethodFinderHit[] = [];
    const client = new LiveMethodFinderClient({ host: config.methodFinderHost, port: config.methodFinderPort });
    if (client.enabled) {
      liveHits.push(...(await client.query(parsed)));
    } else if (this.sessions.getActive()) {
      const result = await this.sessions.evaluate(`method_finder.method_names_matching("${parsed.methodName ?? parsed.text ?? ""}")`);
      liveHits.push(...parseLiveSessionHits(result.output));
    }

    if (config.methodFinderMode === "live") {
      return liveHits.slice(0, config.methodFinderMaxResults);
    }
    return mergeMethodFinderHits(workspaceHits, liveHits, config.methodFinderMaxResults);
  }
}

async function openHit(hit: MethodFinderHit): Promise<void> {
  if (!hit.filePath) {
    void vscode.window.showInformationMessage(`${hit.className}.${hit.methodName} (live result, no source location)`);
    return;
  }
  const document = await vscode.workspace.openTextDocument(hit.filePath);
  const editor = await vscode.window.showTextDocument(document);
  const line = Math.max(0, (hit.line ?? 1) - 1);
  editor.selection = new vscode.Selection(line, 0, line, 0);
  editor.revealRange(new vscode.Range(line, 0, line, 0), vscode.TextEditorRevealType.InCenter);
}

function panelHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <style>
    body { font-family: var(--vscode-font-family); color: var(--vscode-foreground); padding: 12px; }
    input { width: 100%; padding: 6px; margin-bottom: 8px; }
    .hit { padding: 6px 4px; cursor: pointer; border-bottom: 1px solid var(--vscode-editorWidget-border); }
    .hit:hover { background: var(--vscode-list-hoverBackground); }
    .meta { opacity: 0.7; font-size: 12px; }
  </style>
</head>
<body>
  <h2>Method Finder</h2>
  <input id="q" placeholder="employee.display *b *loc" />
  <div id="results"></div>
  <script>
    const vscode = acquireVsCodeApi();
    const input = document.getElementById('q');
    const results = document.getElementById('results');
    input.addEventListener('input', () => vscode.postMessage({ type: 'query', query: input.value }));
    window.addEventListener('message', (event) => {
      const hits = event.data.hits || [];
      results.innerHTML = hits.map((hit, index) => {
        const label = hit.methodName ? hit.className + '.' + hit.methodName : hit.className;
        const meta = [hit.pragma && hit.pragma.classifyLevel, hit.moduleName, hit.source].filter(Boolean).join(' · ');
        return '<div class="hit" data-index="' + index + '"><div>' + label + '</div><div class="meta">' + meta + '</div></div>';
      }).join('');
      [...results.querySelectorAll('.hit')].forEach((node) => {
        node.addEventListener('click', () => vscode.postMessage({ type: 'open', hit: hits[Number(node.dataset.index)] }));
      });
    });
  </script>
</body>
</html>`;
}
