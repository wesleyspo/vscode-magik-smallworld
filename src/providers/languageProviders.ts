import * as vscode from "vscode";
import { readConfig } from "../config";
import { collectMagikCodeLenses } from "../language/codeLens";
import { diagnoseMagik } from "../language/diagnostics";
import { formatMagik, formatMagikRange } from "../language/formatter";
import { collectMagikQuickFixes } from "../language/quickFixes";
import { MAGIK_KEYWORDS, DEFINITION_HELPERS, PRAGMA_CLASSIFY_LEVELS } from "../language/keywords";
import { parseMagik } from "../language/parser";
import type { IndexedDefinition } from "../indexer/types";
import type { WorkspaceIndexer } from "../indexer/workspaceIndexer";

const MAGIK_SELECTOR: vscode.DocumentSelector = { language: "magik", scheme: "file" };

export function registerLanguageProviders(context: vscode.ExtensionContext, indexer: WorkspaceIndexer, diagnostics: vscode.DiagnosticCollection): void {
  context.subscriptions.push(
    vscode.languages.registerDocumentFormattingEditProvider(MAGIK_SELECTOR, new MagikFormatter()),
    vscode.languages.registerDocumentRangeFormattingEditProvider(MAGIK_SELECTOR, new MagikFormatter()),
    vscode.languages.registerDefinitionProvider(MAGIK_SELECTOR, new MagikDefinitionProvider(indexer)),
    vscode.languages.registerReferenceProvider(MAGIK_SELECTOR, new MagikReferenceProvider(indexer)),
    vscode.languages.registerHoverProvider(MAGIK_SELECTOR, new MagikHoverProvider(indexer)),
    vscode.languages.registerCompletionItemProvider(MAGIK_SELECTOR, new MagikCompletionProvider(indexer), ".", ":", "_"),
    vscode.languages.registerDocumentSymbolProvider(MAGIK_SELECTOR, new MagikDocumentSymbolProvider()),
    vscode.languages.registerWorkspaceSymbolProvider(new MagikWorkspaceSymbolProvider(indexer)),
    vscode.languages.registerTypeHierarchyProvider(MAGIK_SELECTOR, new MagikTypeHierarchyProvider(indexer)),
    vscode.languages.registerCodeLensProvider(MAGIK_SELECTOR, new MagikCodeLensProvider()),
    vscode.languages.registerCodeActionsProvider(MAGIK_SELECTOR, new MagikCodeActionProvider(), {
      providedCodeActionKinds: [vscode.CodeActionKind.QuickFix],
    }),
  );

  const refresh = (document: vscode.TextDocument): void => {
    if (document.languageId !== "magik") {
      return;
    }
    const config = readConfig();
    const items = diagnoseMagik(document.getText(), { missingDollar: config.missingDollar, missingPragma: config.missingPragma }).map(
      (item) =>
        Object.assign(
          new vscode.Diagnostic(
            new vscode.Range(item.startLine - 1, item.startColumn - 1, item.endLine - 1, item.endColumn - 1),
            item.message,
            item.severity === "error" ? vscode.DiagnosticSeverity.Error : vscode.DiagnosticSeverity.Warning,
          ),
          { code: item.code, source: "magik" },
        ),
    );
    diagnostics.set(document.uri, items);
    indexer.updateMagikFile(document.uri.fsPath, document.getText());
  };

  context.subscriptions.push(
    vscode.workspace.onDidOpenTextDocument(refresh),
    vscode.workspace.onDidChangeTextDocument((event) => refresh(event.document)),
    vscode.workspace.onDidCloseTextDocument((document) => diagnostics.delete(document.uri)),
  );
  vscode.workspace.textDocuments.forEach(refresh);
}

class MagikFormatter implements vscode.DocumentFormattingEditProvider, vscode.DocumentRangeFormattingEditProvider {
  provideDocumentFormattingEdits(document: vscode.TextDocument): vscode.TextEdit[] {
    const config = readConfig();
    const formatted = formatMagik(document.getText(), {
      indentSize: config.indentSize,
      insertSpaces: config.insertSpaces,
      dollarOnOwnLine: config.dollarOnOwnLine,
    });
    const full = new vscode.Range(document.positionAt(0), document.positionAt(document.getText().length));
    return [vscode.TextEdit.replace(full, formatted)];
  }

  provideDocumentRangeFormattingEdits(document: vscode.TextDocument, range: vscode.Range): vscode.TextEdit[] {
    const config = readConfig();
    const formatted = formatMagikRange(document.getText(), range.start.line + 1, range.end.line + 1, {
      indentSize: config.indentSize,
      insertSpaces: config.insertSpaces,
      dollarOnOwnLine: config.dollarOnOwnLine,
    });
    const full = new vscode.Range(document.positionAt(0), document.positionAt(document.getText().length));
    return [vscode.TextEdit.replace(full, formatted)];
  }
}

function wordAt(document: vscode.TextDocument, position: vscode.Position): { owner?: string; name: string } | undefined {
  const range = document.getWordRangeAtPosition(position, /[A-Za-z_!][\w!?]*/);
  if (!range) {
    return undefined;
  }
  const name = document.getText(range);
  const line = document.lineAt(position.line).text;
  const prefix = line.slice(0, range.start.character);
  const ownerMatch = /([A-Za-z_!][\w!?]*)\.$/.exec(prefix);
  return { owner: ownerMatch?.[1], name };
}

function toLocation(definition: IndexedDefinition): vscode.Location {
  return new vscode.Location(
    vscode.Uri.file(definition.filePath),
    new vscode.Position(definition.range.startLine - 1, Math.max(0, definition.range.startColumn - 1)),
  );
}

class MagikDefinitionProvider implements vscode.DefinitionProvider {
  constructor(private readonly indexer: WorkspaceIndexer) {}

  provideDefinition(document: vscode.TextDocument, position: vscode.Position): vscode.Definition | undefined {
    const word = wordAt(document, position);
    if (!word) {
      return undefined;
    }
    if (word.name === "_super" || document.getText(new vscode.Range(new vscode.Position(position.line, Math.max(0, position.character - 6)), position)).includes("_super")) {
      const parsed = parseMagik(document.getText(), document.uri.fsPath);
      const method = parsed.definitions.find((definition) => definition.kind === "method" && position.line + 1 >= definition.range.startLine && position.line + 1 <= definition.range.endLine);
      if (method?.owner) {
        const parents = this.indexer.parentsOf(method.owner);
        const hits = parents.flatMap((parent) => this.indexer.findDefinitions(method.name, parent));
        return hits.map(toLocation);
      }
    }
    const hits = this.indexer.findDefinitions(word.name, word.owner);
    return hits.map(toLocation);
  }
}

class MagikReferenceProvider implements vscode.ReferenceProvider {
  constructor(private readonly indexer: WorkspaceIndexer) {}

  provideReferences(document: vscode.TextDocument, position: vscode.Position): vscode.Location[] {
    const word = wordAt(document, position);
    if (!word) {
      return [];
    }
    return this.indexer.findReferences(word.name).map(toLocation);
  }
}

class MagikHoverProvider implements vscode.HoverProvider {
  constructor(private readonly indexer: WorkspaceIndexer) {}

  provideHover(document: vscode.TextDocument, position: vscode.Position): vscode.Hover | undefined {
    const word = wordAt(document, position);
    if (!word) {
      return undefined;
    }
    const hits = this.indexer.findDefinitions(word.name, word.owner);
    const hit = hits[0];
    if (!hit) {
      return undefined;
    }
    const md = new vscode.MarkdownString();
    md.appendMarkdown(`**${hit.owner ? `${hit.owner}.` : ""}${hit.name}**  \n`);
    md.appendMarkdown(`${hit.kind}${hit.moduleName ? ` · module \`${hit.moduleName}\`` : ""}${hit.packageName ? ` · package \`${hit.packageName}\`` : ""}  \n`);
    if (hit.parameters.length > 0) {
      md.appendMarkdown(`Parameters: \`${hit.parameters.map((parameter) => parameter.name).join(", ")}\`  \n`);
    }
    if (hit.pragma) {
      md.appendMarkdown(`Pragma: \`${hit.pragma.raw}\`  \n`);
    }
    if (hit.parents.length > 0) {
      md.appendMarkdown(`Parents: ${hit.parents.map((parent) => `\`${parent}\``).join(", ")}  \n`);
    }
    if (hit.docs.length > 0) {
      md.appendMarkdown(`\n${hit.docs.join("\n")}`);
    }
    return new vscode.Hover(md);
  }
}

class MagikCompletionProvider implements vscode.CompletionItemProvider {
  constructor(private readonly indexer: WorkspaceIndexer) {}

  provideCompletionItems(document: vscode.TextDocument, position: vscode.Position): vscode.CompletionItem[] {
    const items: vscode.CompletionItem[] = [];
    for (const keyword of MAGIK_KEYWORDS) {
      items.push(new vscode.CompletionItem(keyword, vscode.CompletionItemKind.Keyword));
    }
    for (const helper of DEFINITION_HELPERS) {
      items.push(new vscode.CompletionItem(helper, vscode.CompletionItemKind.Function));
    }
    for (const level of PRAGMA_CLASSIFY_LEVELS) {
      items.push(new vscode.CompletionItem(level, vscode.CompletionItemKind.EnumMember));
    }
    const line = document.lineAt(position.line).text.slice(0, position.character);
    const ownerMatch = /([A-Za-z_!][\w!?]*)\.$/.exec(line);
    const definitions = this.indexer.getSnapshot().definitions;
    for (const definition of definitions) {
      if (definition.kind === "pragma" || definition.kind === "package") {
        continue;
      }
      if (ownerMatch && definition.owner && definition.owner !== ownerMatch[1]) {
        continue;
      }
      const kind =
        definition.kind === "method"
          ? vscode.CompletionItemKind.Method
          : definition.kind === "exemplar" || definition.kind === "mixin"
            ? vscode.CompletionItemKind.Class
            : vscode.CompletionItemKind.Field;
      const item = new vscode.CompletionItem(definition.name, kind);
      item.detail = definition.owner ? `${definition.owner}.${definition.name}` : definition.kind;
      items.push(item);
    }
    return items;
  }
}

class MagikDocumentSymbolProvider implements vscode.DocumentSymbolProvider {
  provideDocumentSymbols(document: vscode.TextDocument): vscode.DocumentSymbol[] {
    const parsed = parseMagik(document.getText(), document.uri.fsPath);
    return parsed.definitions
      .filter((definition) => definition.kind !== "pragma")
      .map((definition) => {
        const kind =
          definition.kind === "method"
            ? vscode.SymbolKind.Method
            : definition.kind === "exemplar" || definition.kind === "mixin"
              ? vscode.SymbolKind.Class
              : vscode.SymbolKind.Variable;
        const range = new vscode.Range(definition.range.startLine - 1, 0, definition.range.endLine - 1, 0);
        return new vscode.DocumentSymbol(definition.owner ? `${definition.owner}.${definition.name}` : definition.name, definition.kind, kind, range, range);
      });
  }
}

class MagikWorkspaceSymbolProvider implements vscode.WorkspaceSymbolProvider {
  constructor(private readonly indexer: WorkspaceIndexer) {}

  provideWorkspaceSymbols(query: string): vscode.SymbolInformation[] {
    const needle = query.toLowerCase();
    return this.indexer
      .getSnapshot()
      .definitions.filter((definition) => definition.kind !== "pragma" && definition.name.toLowerCase().includes(needle))
      .slice(0, 200)
      .map(
        (definition) =>
          new vscode.SymbolInformation(
            definition.owner ? `${definition.owner}.${definition.name}` : definition.name,
            definition.kind === "method" ? vscode.SymbolKind.Method : vscode.SymbolKind.Class,
            definition.moduleName ?? "",
            toLocation(definition),
          ),
      );
  }
}

class MagikTypeHierarchyProvider implements vscode.TypeHierarchyProvider {
  constructor(private readonly indexer: WorkspaceIndexer) {}

  prepareTypeHierarchy(document: vscode.TextDocument, position: vscode.Position): vscode.TypeHierarchyItem | undefined {
    const word = wordAt(document, position);
    if (!word) {
      return undefined;
    }
    const hit = this.indexer.getSnapshot().definitions.find((definition) => (definition.kind === "exemplar" || definition.kind === "mixin") && definition.name === word.name);
    if (!hit) {
      return undefined;
    }
    return this.toItem(hit);
  }

  provideTypeHierarchySupertypes(item: vscode.TypeHierarchyItem): vscode.TypeHierarchyItem[] {
    const hit = this.indexer.getSnapshot().definitions.find((definition) => definition.name === item.name && (definition.kind === "exemplar" || definition.kind === "mixin"));
    if (!hit) {
      return [];
    }
    return hit.parents
      .map((parent) => this.indexer.getSnapshot().definitions.find((definition) => definition.name === parent && (definition.kind === "exemplar" || definition.kind === "mixin")))
      .filter((definition): definition is IndexedDefinition => Boolean(definition))
      .map((definition) => this.toItem(definition));
  }

  provideTypeHierarchySubtypes(item: vscode.TypeHierarchyItem): vscode.TypeHierarchyItem[] {
    return this.indexer.childrenOf(item.name).map((definition) => this.toItem(definition));
  }

  private toItem(definition: IndexedDefinition): vscode.TypeHierarchyItem {
    const range = new vscode.Range(definition.range.startLine - 1, 0, definition.range.endLine - 1, 0);
    return new vscode.TypeHierarchyItem(vscode.SymbolKind.Class, definition.name, definition.moduleName ?? "", vscode.Uri.file(definition.filePath), range, range);
  }
}

class MagikCodeLensProvider implements vscode.CodeLensProvider {
  provideCodeLenses(document: vscode.TextDocument): vscode.CodeLens[] {
    return collectMagikCodeLenses(document.getText()).map((lens) => {
      const range = new vscode.Range(lens.line - 1, 0, lens.line - 1, 0);
      const command =
        lens.action === "compile"
          ? "magik.transmitMethod"
          : lens.action === "references"
            ? "editor.action.referenceSearch.trigger"
            : lens.action === "hierarchy"
              ? "editor.showTypeHierarchy"
              : "magik.traceMethod";
      return new vscode.CodeLens(range, {
        title: lens.title,
        command,
        arguments: command.startsWith("magik.") ? [] : undefined,
      });
    });
  }
}

class MagikCodeActionProvider implements vscode.CodeActionProvider {
  provideCodeActions(document: vscode.TextDocument, _range: vscode.Range, context: vscode.CodeActionContext): vscode.CodeAction[] {
    const diagnostics = diagnoseMagik(document.getText());
    const relevant = diagnostics.filter((item) =>
      context.diagnostics.some((diagnostic) => diagnostic.code === item.code || diagnostic.message === item.message),
    );
    return collectMagikQuickFixes(document.getText(), relevant.length > 0 ? relevant : diagnostics).map((fix) => {
      const action = new vscode.CodeAction(fix.title, vscode.CodeActionKind.QuickFix);
      const edit = new vscode.WorkspaceEdit();
      const start = new vscode.Position(fix.startLine - 1, 0);
      const endLine = document.lineAt(Math.min(fix.endLine, document.lineCount) - 1);
      const end = new vscode.Position(fix.endLine - 1, endLine.text.length);
      edit.replace(document.uri, new vscode.Range(start, end), fix.newText);
      action.edit = edit;
      action.diagnostics = [...context.diagnostics];
      return action;
    });
  }
}
