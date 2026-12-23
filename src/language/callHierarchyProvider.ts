import * as vscode from "vscode";
import type { CodeGraphyGraph } from "../indexer/codegraphyBridge";
import type { WorkspaceIndexer } from "../indexer/workspaceIndexer";
import {
  collectIncomingCalls,
  collectOutgoingCalls,
  prepareCallHierarchyTarget,
  type CallHierarchyTarget,
} from "./callHierarchy";

function toRange(range: { startLine: number; endLine: number; startColumn: number; endColumn: number }): vscode.Range {
  return new vscode.Range(
    Math.max(0, range.startLine - 1),
    Math.max(0, range.startColumn - 1),
    Math.max(0, range.endLine - 1),
    Math.max(0, range.endColumn - 1),
  );
}

function symbolKind(kind: CallHierarchyTarget["kind"]): vscode.SymbolKind {
  if (kind === "method" || kind === "slotAccess") {
    return vscode.SymbolKind.Method;
  }
  if (kind === "exemplar" || kind === "mixin") {
    return vscode.SymbolKind.Class;
  }
  if (kind === "proc" || kind === "global") {
    return vscode.SymbolKind.Function;
  }
  return vscode.SymbolKind.Function;
}

function toItem(target: CallHierarchyTarget): vscode.CallHierarchyItem {
  const uri = vscode.Uri.file(target.filePath);
  const item = new vscode.CallHierarchyItem(
    symbolKind(target.kind),
    target.owner ? `${target.owner}.${target.name}` : target.name,
    target.detail ?? target.kind,
    uri,
    toRange(target.range),
    toRange(target.selectionRange),
  );
  return item;
}

function fromItem(item: vscode.CallHierarchyItem): CallHierarchyTarget {
  const dotted = /^([A-Za-z_!][\w!?]*)\.([A-Za-z_!][\w!?]*)$/.exec(item.name);
  return {
    kind: item.kind === vscode.SymbolKind.Class ? "exemplar" : item.kind === vscode.SymbolKind.Method ? "method" : "proc",
    name: dotted?.[2] ?? item.name,
    owner: dotted?.[1],
    filePath: item.uri.fsPath,
    range: {
      startLine: item.range.start.line + 1,
      endLine: item.range.end.line + 1,
      startColumn: item.range.start.character + 1,
      endColumn: item.range.end.character + 1,
    },
    selectionRange: {
      startLine: item.selectionRange.start.line + 1,
      endLine: item.selectionRange.end.line + 1,
      startColumn: item.selectionRange.start.character + 1,
      endColumn: item.selectionRange.end.character + 1,
    },
    detail: item.detail,
  };
}

export class MagikCallHierarchyProvider implements vscode.CallHierarchyProvider {
  constructor(
    private readonly indexer: WorkspaceIndexer,
    private readonly graphProvider: () => CodeGraphyGraph | undefined = () => undefined,
  ) {}

  prepareCallHierarchy(document: vscode.TextDocument, position: vscode.Position): vscode.CallHierarchyItem | undefined {
    const target = prepareCallHierarchyTarget(this.indexer, document.getText(), document.uri.fsPath, position.line + 1, position.character + 1);
    return target ? toItem(target) : undefined;
  }

  provideCallHierarchyIncomingCalls(item: vscode.CallHierarchyItem): vscode.CallHierarchyIncomingCall[] {
    const target = fromItem(item);
    return collectIncomingCalls(this.indexer, target, this.graphProvider()).map(
      (incoming) => new vscode.CallHierarchyIncomingCall(toItem(incoming.from), incoming.fromRanges.map(toRange)),
    );
  }

  provideCallHierarchyOutgoingCalls(item: vscode.CallHierarchyItem): vscode.CallHierarchyOutgoingCall[] {
    const target = fromItem(item);
    let source: string | undefined;
    try {
      source = vscode.workspace.textDocuments.find((document) => document.uri.fsPath === target.filePath)?.getText();
    } catch {
      source = undefined;
    }
    return collectOutgoingCalls(this.indexer, target, source, this.graphProvider()).map(
      (outgoing) => new vscode.CallHierarchyOutgoingCall(toItem(outgoing.to), outgoing.fromRanges.map(toRange)),
    );
  }
}
