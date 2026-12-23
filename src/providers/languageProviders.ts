import * as vscode from "vscode";
import { readConfig } from "../config";
import { collectMagikCodeLenses } from "../language/codeLens";
import { MagikCallHierarchyProvider } from "../language/callHierarchyProvider";
import type { CodeGraphyGraph } from "../indexer/codegraphyBridge";
import { messageKeyAt } from "../language/callExtractor";
import { diagnoseMagik } from "../language/diagnostics";
import { collectFoldingRanges } from "../language/folding";
import { formatMagik, formatMagikRange, indentMagik } from "../language/formatter";
import { findLocalRenameTarget } from "../language/localRename";
import { onTypeEdits } from "../language/onTypeFormat";
import { parseGisAliases } from "../indexer/gisAliases";
import { collectMagikQuickFixes } from "../language/quickFixes";
import { collectCompletions, resolveHover, resolveSignature } from "../language/intelligence";
import { parseMagik } from "../language/parser";
import type { IndexedDefinition } from "../indexer/types";
import type { WorkspaceIndexer } from "../indexer/workspaceIndexer";

const MAGIK_SELECTOR: vscode.DocumentSelector = { language: "magik", scheme: "file" };

export function formatOptions(config: ReturnType<typeof readConfig>, formatOperators: boolean) {
  return {
    indentSize: config.indentSize,
    insertSpaces: config.insertSpaces,
    dollarOnOwnLine: config.dollarOnOwnLine,
    formatOperators,
    trimTrailingWhitespace: config.trimTrailingWhitespace,
    insertFinalNewline: config.insertFinalNewline,
  };
}

export function indentDocument(document: vscode.TextDocument, startLine?: number, endLine?: number): string {
  const config = readConfig();
  if (startLine && endLine) {
    return formatMagikRange(document.getText(), startLine, endLine, formatOptions(config, false));
  }
  return indentMagik(document.getText(), formatOptions(config, false));
}

export function formatDocument(document: vscode.TextDocument, startLine?: number, endLine?: number): string {
  const config = readConfig();
  if (startLine && endLine) {
    return formatMagikRange(document.getText(), startLine, endLine, formatOptions(config, config.formatOperators));
  }
  return formatMagik(document.getText(), formatOptions(config, config.formatOperators));
}

export function registerLanguageProviders(
  context: vscode.ExtensionContext,
  indexer: WorkspaceIndexer,
  diagnostics: vscode.DiagnosticCollection,
  graphProvider: () => CodeGraphyGraph | undefined = () => undefined,
): void {
  context.subscriptions.push(
    vscode.languages.registerDocumentFormattingEditProvider(MAGIK_SELECTOR, new MagikFormatter()),
    vscode.languages.registerDocumentRangeFormattingEditProvider(MAGIK_SELECTOR, new MagikFormatter()),
    vscode.languages.registerDefinitionProvider(MAGIK_SELECTOR, new MagikDefinitionProvider(indexer)),
    vscode.languages.registerReferenceProvider(MAGIK_SELECTOR, new MagikReferenceProvider(indexer)),
    vscode.languages.registerHoverProvider(MAGIK_SELECTOR, new MagikHoverProvider(indexer)),
    vscode.languages.registerCompletionItemProvider(MAGIK_SELECTOR, new MagikCompletionProvider(indexer), ".", ":", "_", "="),
    vscode.languages.registerSignatureHelpProvider(MAGIK_SELECTOR, new MagikSignatureHelpProvider(indexer), "(", ","),
    vscode.languages.registerDocumentSymbolProvider(MAGIK_SELECTOR, new MagikDocumentSymbolProvider()),
    vscode.languages.registerWorkspaceSymbolProvider(new MagikWorkspaceSymbolProvider(indexer)),
    vscode.languages.registerTypeHierarchyProvider(MAGIK_SELECTOR, new MagikTypeHierarchyProvider(indexer)),
    vscode.languages.registerCallHierarchyProvider(MAGIK_SELECTOR, new MagikCallHierarchyProvider(indexer, graphProvider)),
    vscode.languages.registerCodeLensProvider(MAGIK_SELECTOR, new MagikCodeLensProvider()),
    vscode.languages.registerCodeActionsProvider(MAGIK_SELECTOR, new MagikCodeActionProvider(), {
      providedCodeActionKinds: [vscode.CodeActionKind.QuickFix],
    }),
    vscode.languages.registerOnTypeFormattingEditProvider(MAGIK_SELECTOR, new MagikOnTypeFormatter(), "\n", " ", ")"),
    vscode.languages.registerFoldingRangeProvider(MAGIK_SELECTOR, new MagikFoldingProvider()),
    vscode.languages.registerRenameProvider(MAGIK_SELECTOR, new MagikRenameProvider()),
    vscode.languages.registerCodeLensProvider({ language: "magik-aliases", scheme: "file" }, new GisAliasesCodeLensProvider()),
  );

  const refresh = (document: vscode.TextDocument): void => {
    if (document.languageId !== "magik") {
      return;
    }
    const config = readConfig();
    const knownExemplars = indexer
      .getSnapshot()
      .definitions.filter((definition) => definition.kind === "exemplar" || definition.kind === "mixin")
      .map((definition) => definition.name);
    const items = diagnoseMagik(document.getText(), { missingDollar: config.missingDollar, missingPragma: config.missingPragma, knownExemplars }).map(
      (item) =>
        Object.assign(
          new vscode.Diagnostic(
            new vscode.Range(item.startLine - 1, item.startColumn - 1, item.endLine - 1, item.endColumn - 1),
            item.message,
            item.severity === "error"
              ? vscode.DiagnosticSeverity.Error
              : item.severity === "information"
                ? vscode.DiagnosticSeverity.Information
                : vscode.DiagnosticSeverity.Warning,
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
    const formatted = formatMagik(document.getText(), formatOptions(config, true));
    const full = new vscode.Range(document.positionAt(0), document.positionAt(document.getText().length));
    return [vscode.TextEdit.replace(full, formatted)];
  }

  provideDocumentRangeFormattingEdits(document: vscode.TextDocument, range: vscode.Range): vscode.TextEdit[] {
    const config = readConfig();
    const formatted = formatMagikRange(document.getText(), range.start.line + 1, range.end.line + 1, formatOptions(config, true));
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
    const message = messageKeyAt(document.getText(), position.line + 1, position.character + 1);
    if (message) {
      const hits = this.indexer.findMessage(message.key);
      if (hits.length > 0) {
        return hits.map(
          (entry) =>
            new vscode.Location(
              vscode.Uri.file(entry.filePath),
              new vscode.Range(entry.startLine - 1, Math.max(0, entry.startColumn - 1), entry.startLine - 1, entry.startColumn - 1 + entry.key.length),
            ),
        );
      }
    }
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
    const message = messageKeyAt(document.getText(), position.line + 1, position.character + 1);
    if (message) {
      const entries = this.indexer.findMessage(message.key);
      if (entries.length > 0) {
        const md = new vscode.MarkdownString();
        md.appendMarkdown(`**Message** \`:${message.key}\`\n\n`);
        for (const entry of entries) {
          md.appendMarkdown(`${entry.language ? `_${entry.language}_ · ` : ""}${entry.text || "_(empty)_"}\n\n`);
        }
        return new vscode.Hover(md);
      }
    }
    const word = wordAt(document, position);
    if (!word) {
      return undefined;
    }
    const info = resolveHover(word.name, word.owner, this.indexer);
    if (!info) {
      return undefined;
    }
    const md = new vscode.MarkdownString();
    md.appendMarkdown(`**${info.title}**  \n`);
    if (info.signature) {
      md.appendMarkdown(`\`${info.signature}\`  \n`);
    }
    if (info.receiver) {
      md.appendMarkdown(`Receiver: \`${info.receiver}\`  \n`);
    }
    if (info.inheritance.length > 0) {
      md.appendMarkdown(`Inheritance: ${info.inheritance.map((item) => `\`${item}\``).join(" → ")}  \n`);
    }
    if (info.pragma) {
      md.appendMarkdown(`Pragma: \`${info.pragma}\`  \n`);
    }
    if (info.origin) {
      md.appendMarkdown(`Origin: ${info.origin}  \n`);
    }
    if (info.docs.length > 0) {
      md.appendMarkdown(`\n${info.docs.map((line) => `## ${line}`).join("\n")}`);
    }
    return new vscode.Hover(md);
  }
}

class MagikCompletionProvider implements vscode.CompletionItemProvider {
  constructor(private readonly indexer: WorkspaceIndexer) {}

  provideCompletionItems(document: vscode.TextDocument, position: vscode.Position): vscode.CompletionItem[] {
    return collectCompletions(document.getText(), position.line + 1, position.character + 1, this.indexer).map((entry) => {
      const kind =
        entry.kind === "method"
          ? vscode.CompletionItemKind.Method
          : entry.kind === "class"
            ? vscode.CompletionItemKind.Class
            : entry.kind === "slot"
              ? vscode.CompletionItemKind.Field
              : entry.kind === "pragma"
                ? vscode.CompletionItemKind.EnumMember
                : entry.kind === "keyword"
                  ? vscode.CompletionItemKind.Keyword
                  : vscode.CompletionItemKind.Function;
      const item = new vscode.CompletionItem(entry.label, kind);
      item.detail = entry.detail;
      if (entry.documentation) {
        item.documentation = new vscode.MarkdownString(entry.documentation);
      }
      if (entry.insertText) {
        item.insertText = entry.insertText;
      }
      return item;
    });
  }
}

class MagikSignatureHelpProvider implements vscode.SignatureHelpProvider {
  constructor(private readonly indexer: WorkspaceIndexer) {}

  provideSignatureHelp(document: vscode.TextDocument, position: vscode.Position): vscode.SignatureHelp | undefined {
    const signature = resolveSignature(document.getText(), position.line + 1, position.character + 1, this.indexer);
    if (!signature) {
      return undefined;
    }
    const help = new vscode.SignatureHelp();
    const info = new vscode.SignatureInformation(signature.label, new vscode.MarkdownString(signature.documentation));
    info.parameters = signature.parameters.map((parameter) => new vscode.ParameterInformation(parameter));
    help.signatures = [info];
    help.activeSignature = 0;
    help.activeParameter = Math.min(signature.activeParameter, Math.max(signature.parameters.length - 1, 0));
    return help;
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
              : lens.action === "callHierarchy"
                ? "editor.showCallHierarchy"
                : lens.action === "callGraph"
                  ? "magik.showCallGraph"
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

class MagikOnTypeFormatter implements vscode.OnTypeFormattingEditProvider {
  provideOnTypeFormattingEdits(document: vscode.TextDocument, position: vscode.Position, ch: string): vscode.TextEdit[] {
    const config = readConfig();
    return onTypeEdits(document.getText(), position.line + 1, position.character + 1, ch, {
      indentSize: config.indentSize,
      insertSpaces: config.insertSpaces,
      autoUnderscoreKeywords: config.autoUnderscoreKeywords,
    }).map((edit) =>
      vscode.TextEdit.replace(
        new vscode.Range(edit.startLine - 1, edit.startColumn - 1, edit.endLine - 1, edit.endColumn - 1),
        edit.newText,
      ),
    );
  }
}

class MagikFoldingProvider implements vscode.FoldingRangeProvider {
  provideFoldingRanges(document: vscode.TextDocument): vscode.FoldingRange[] {
    return collectFoldingRanges(document.getText()).map(
      (range) => new vscode.FoldingRange(range.startLine - 1, range.endLine - 1, range.kind === "comment" ? vscode.FoldingRangeKind.Comment : vscode.FoldingRangeKind.Region),
    );
  }
}

class MagikRenameProvider implements vscode.RenameProvider {
  prepareRename(document: vscode.TextDocument, position: vscode.Position): vscode.Range | undefined {
    const target = findLocalRenameTarget(document.getText(), position.line + 1, position.character + 1);
    if (!target) {
      return undefined;
    }
    const occurrence = target.occurrences.find((item) => item.line === position.line + 1);
    if (!occurrence) {
      return undefined;
    }
    return new vscode.Range(occurrence.line - 1, occurrence.startColumn - 1, occurrence.line - 1, occurrence.endColumn - 1);
  }

  provideRenameEdits(document: vscode.TextDocument, position: vscode.Position, newName: string): vscode.WorkspaceEdit | undefined {
    const target = findLocalRenameTarget(document.getText(), position.line + 1, position.character + 1);
    if (!target) {
      return undefined;
    }
    const edit = new vscode.WorkspaceEdit();
    for (const occurrence of target.occurrences) {
      edit.replace(
        document.uri,
        new vscode.Range(occurrence.line - 1, occurrence.startColumn - 1, occurrence.line - 1, occurrence.endColumn - 1),
        newName,
      );
    }
    return edit;
  }
}

class GisAliasesCodeLensProvider implements vscode.CodeLensProvider {
  provideCodeLenses(document: vscode.TextDocument): vscode.CodeLens[] {
    return parseGisAliases(document.getText()).map((stanza) => {
      const range = new vscode.Range(stanza.line - 1, 0, stanza.line - 1, 0);
      return new vscode.CodeLens(range, {
        title: "▶ Start Smallworld Session",
        command: "magik.startAliasSession",
        arguments: [stanza.name, document.uri.fsPath],
      });
    });
  }
}
