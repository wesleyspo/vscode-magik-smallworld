import * as vscode from "vscode";
import { diagnoseMsgFile, parseMsgFile } from "./msgParser";
import { messageKeyAt } from "./callExtractor";
import type { WorkspaceIndexer } from "../indexer/workspaceIndexer";

const MSG_SELECTOR: vscode.DocumentSelector = [{ language: "magik-msg", scheme: "file" }, { pattern: "**/*.msg", scheme: "file" }];

export function registerMsgProviders(context: vscode.ExtensionContext, indexer: WorkspaceIndexer, diagnostics: vscode.DiagnosticCollection): void {
  context.subscriptions.push(
    vscode.languages.registerDocumentSymbolProvider(MSG_SELECTOR, new MagikMsgDocumentSymbolProvider()),
    vscode.languages.registerDefinitionProvider({ language: "magik", scheme: "file" }, new MagikMsgDefinitionProvider(indexer)),
    vscode.languages.registerHoverProvider({ language: "magik", scheme: "file" }, new MagikMsgHoverProvider(indexer)),
  );

  const refresh = (document: vscode.TextDocument): void => {
    if (document.languageId !== "magik-msg" && !document.fileName.toLowerCase().endsWith(".msg")) {
      return;
    }
    indexer.updateMsgFile(document.uri.fsPath, document.getText());
    const items = diagnoseMsgFile(document.getText(), document.uri.fsPath).map((item) =>
      Object.assign(
        new vscode.Diagnostic(
          new vscode.Range(item.startLine - 1, item.startColumn - 1, item.endLine - 1, item.endColumn - 1),
          item.message,
          vscode.DiagnosticSeverity.Error,
        ),
        { code: item.code, source: "magik-msg" },
      ),
    );
    diagnostics.set(document.uri, items);
  };

  context.subscriptions.push(
    vscode.workspace.onDidOpenTextDocument(refresh),
    vscode.workspace.onDidChangeTextDocument((event) => refresh(event.document)),
    vscode.workspace.onDidSaveTextDocument(refresh),
    vscode.workspace.onDidCloseTextDocument((document) => diagnostics.delete(document.uri)),
  );
  vscode.workspace.textDocuments.forEach(refresh);
}

class MagikMsgDocumentSymbolProvider implements vscode.DocumentSymbolProvider {
  provideDocumentSymbols(document: vscode.TextDocument): vscode.DocumentSymbol[] {
    const parsed = parseMsgFile(document.getText(), document.uri.fsPath);
    const symbols: vscode.DocumentSymbol[] = [];
    if (parsed.metadata.language) {
      const range = new vscode.Range(0, 0, 0, 0);
      symbols.push(new vscode.DocumentSymbol(`language ${parsed.metadata.language}`, "metadata", vscode.SymbolKind.Namespace, range, range));
    }
    for (const entry of parsed.entries) {
      const range = new vscode.Range(entry.startLine - 1, 0, Math.max(entry.startLine, entry.endLine) - 1, 0);
      const selection = new vscode.Range(entry.startLine - 1, Math.max(0, entry.startColumn - 1), entry.startLine - 1, entry.endColumn - 1);
      symbols.push(new vscode.DocumentSymbol(`:${entry.key}`, entry.text.split("\n")[0] ?? "", vscode.SymbolKind.String, range, selection));
    }
    return symbols;
  }
}

class MagikMsgDefinitionProvider implements vscode.DefinitionProvider {
  constructor(private readonly indexer: WorkspaceIndexer) {}

  provideDefinition(document: vscode.TextDocument, position: vscode.Position): vscode.Definition | undefined {
    const hit = messageKeyAt(document.getText(), position.line + 1, position.character + 1);
    if (!hit) {
      return undefined;
    }
    const entries = this.indexer.findMessage(hit.key);
    if (entries.length === 0) {
      return undefined;
    }
    return entries.map(
      (entry) =>
        new vscode.Location(
          vscode.Uri.file(entry.filePath),
          new vscode.Range(entry.startLine - 1, Math.max(0, entry.startColumn - 1), entry.startLine - 1, entry.startColumn - 1 + entry.key.length),
        ),
    );
  }
}

class MagikMsgHoverProvider implements vscode.HoverProvider {
  constructor(private readonly indexer: WorkspaceIndexer) {}

  provideHover(document: vscode.TextDocument, position: vscode.Position): vscode.Hover | undefined {
    const hit = messageKeyAt(document.getText(), position.line + 1, position.character + 1);
    if (!hit) {
      return undefined;
    }
    const entries = this.indexer.findMessage(hit.key);
    if (entries.length === 0) {
      return new vscode.Hover(new vscode.MarkdownString(`Message \`:${hit.key}\` was not found in indexed \`.msg\` files.`));
    }
    const md = new vscode.MarkdownString();
    md.appendMarkdown(`**Message** \`:${hit.key}\`\n\n`);
    for (const entry of entries) {
      md.appendMarkdown(`${entry.language ? `_${entry.language}_ · ` : ""}\`${entry.filePath.replace(/^.*[\\/]/, "")}\`\n\n`);
      md.appendMarkdown(`${entry.text || "_(empty)_"}\n\n`);
    }
    return new vscode.Hover(md);
  }
}
