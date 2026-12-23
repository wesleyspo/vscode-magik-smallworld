import * as vscode from "vscode";
import type { IndexedDefinition } from "../indexer/types";
import type { WorkspaceIndexer } from "../indexer/workspaceIndexer";

type BrowserNode =
  | { kind: "product"; name: string }
  | { kind: "module"; name: string; product?: string }
  | { kind: "exemplar"; definition: IndexedDefinition }
  | { kind: "group"; label: string; owner: string }
  | { kind: "member"; definition: IndexedDefinition };

export class ClassBrowserTreeProvider implements vscode.TreeDataProvider<BrowserNode> {
  private readonly emitter = new vscode.EventEmitter<BrowserNode | undefined>();
  readonly onDidChangeTreeData = this.emitter.event;

  constructor(private readonly indexer: WorkspaceIndexer) {}

  refresh(): void {
    this.emitter.fire(undefined);
  }

  getTreeItem(element: BrowserNode): vscode.TreeItem {
    if (element.kind === "product") {
      return new vscode.TreeItem(element.name, vscode.TreeItemCollapsibleState.Collapsed);
    }
    if (element.kind === "module") {
      return new vscode.TreeItem(element.name, vscode.TreeItemCollapsibleState.Collapsed);
    }
    if (element.kind === "exemplar") {
      const item = new vscode.TreeItem(element.definition.name, vscode.TreeItemCollapsibleState.Collapsed);
      item.description = element.definition.kind;
      item.command = openCommand(element.definition);
      return item;
    }
    if (element.kind === "group") {
      return new vscode.TreeItem(element.label, vscode.TreeItemCollapsibleState.Collapsed);
    }
    const item = new vscode.TreeItem(element.definition.name, vscode.TreeItemCollapsibleState.None);
    item.description = element.definition.kind;
    item.command = openCommand(element.definition);
    return item;
  }

  getChildren(element?: BrowserNode): BrowserNode[] {
    const snapshot = this.indexer.getSnapshot();
    if (!element) {
      const products = snapshot.products.map((product) => ({ kind: "product" as const, name: product.name }));
      if (products.length > 0) {
        return products;
      }
      return snapshot.modules.map((moduleDef) => ({ kind: "module" as const, name: moduleDef.name }));
    }
    if (element.kind === "product") {
      const product = snapshot.products.find((item) => item.name === element.name);
      return (product?.modules ?? []).map((name) => ({ kind: "module" as const, name, product: element.name }));
    }
    if (element.kind === "module") {
      return snapshot.definitions
        .filter((definition) => (definition.kind === "exemplar" || definition.kind === "mixin") && definition.moduleName === element.name)
        .map((definition) => ({ kind: "exemplar" as const, definition }));
    }
    if (element.kind === "exemplar") {
      return [
        { kind: "group", label: "Inheritance", owner: element.definition.name },
        { kind: "group", label: "Methods", owner: element.definition.name },
        { kind: "group", label: "Slots", owner: element.definition.name },
      ];
    }
    if (element.kind === "group" && element.label === "Inheritance") {
      const exemplar = snapshot.definitions.find((definition) => definition.name === element.owner && (definition.kind === "exemplar" || definition.kind === "mixin"));
      return (exemplar?.parents ?? []).map((parent) => ({
        kind: "member" as const,
        definition: {
          kind: "exemplar",
          name: parent,
          parents: [],
          slots: [],
          parameters: [],
          docs: [],
          range: { startLine: 1, endLine: 1, startColumn: 1, endColumn: 1 },
          filePath: exemplar?.filePath ?? "",
        },
      }));
    }
    if (element.kind === "group" && element.label === "Methods") {
      return snapshot.definitions.filter((definition) => definition.kind === "method" && definition.owner === element.owner).map((definition) => ({ kind: "member" as const, definition }));
    }
    if (element.kind === "group" && element.label === "Slots") {
      const exemplar = snapshot.definitions.find((definition) => definition.name === element.owner && definition.kind === "exemplar");
      return (exemplar?.slots ?? []).map((slot) => ({
        kind: "member" as const,
        definition: {
          kind: "slotAccess",
          name: slot,
          owner: element.owner,
          parents: [],
          slots: [slot],
          parameters: [],
          docs: [],
          range: exemplar?.range ?? { startLine: 1, endLine: 1, startColumn: 1, endColumn: 1 },
          filePath: exemplar?.filePath ?? "",
        },
      }));
    }
    return [];
  }
}

function openCommand(definition: IndexedDefinition): vscode.Command | undefined {
  if (!definition.filePath) {
    return undefined;
  }
  return {
    command: "vscode.open",
    title: "Open",
    arguments: [vscode.Uri.file(definition.filePath), { selection: new vscode.Range(definition.range.startLine - 1, 0, definition.range.startLine - 1, 0) }],
  };
}
