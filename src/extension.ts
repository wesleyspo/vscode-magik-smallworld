import * as vscode from "vscode";
import { readConfig } from "./config";
import { methodRanges } from "./language/blockDetector";
import { insertOrUpdatePragma } from "./language/pragma";
import { scaffoldExemplar, scaffoldMethod } from "./language/wizards";
import { WorkspaceIndexer } from "./indexer/workspaceIndexer";
import { loadCodeGraphyGraph, type CodeGraphyGraph } from "./indexer/codegraphyBridge";
import { MagikDebugAdapterFactory, MagikDebugConfigurationProvider } from "./debug/inlineDebugAdapter";
import { formatDocument, indentDocument, registerLanguageProviders } from "./providers/languageProviders";
import { MAGIK_COMMAND_PRESETS } from "./sessions/presets";
import { SessionManager } from "./sessions/sessionManager";
import { MagikTransmitter } from "./sessions/transmitter";
import type { SessionProfile } from "./sessions/types";
import { ClassBrowserTreeProvider } from "./ui/classBrowserTree";
import { MethodFinderController } from "./ui/methodFinder";
import { MagikStatusBar, SessionsTreeProvider } from "./ui/sessionsTree";
import { registerMsgProviders } from "./language/msgProvider";
import { CallGraphPanel } from "./views/callGraphPanel";
import { buildLiveRuntimeQuery, formatLiveRuntimeResult, parseLiveRuntimeOutput } from "./indexer/liveRuntimeQuery";
import { prepareCallHierarchyTarget } from "./language/callHierarchy";

export async function activate(context: vscode.ExtensionContext): Promise<void> {
  const indexer = new WorkspaceIndexer();
  const sessions = new SessionManager();
  const transmitter = new MagikTransmitter(sessions, indexer);
  const diagnostics = vscode.languages.createDiagnosticCollection("magik");
  const sessionsTree = new SessionsTreeProvider(sessions);
  const classBrowser = new ClassBrowserTreeProvider(indexer);
  const methodFinder = new MethodFinderController(indexer, sessions);
  const statusBar = new MagikStatusBar(sessions);
  let codegraphyGraph: CodeGraphyGraph | undefined;
  const graphProvider = (): CodeGraphyGraph | undefined => codegraphyGraph;
  const callGraphPanel = new CallGraphPanel(indexer, graphProvider);
  const msgDiagnostics = vscode.languages.createDiagnosticCollection("magik-msg");

  context.subscriptions.push(diagnostics, msgDiagnostics, statusBar);
  registerLanguageProviders(context, indexer, diagnostics, graphProvider);
  registerMsgProviders(context, indexer, msgDiagnostics);

  vscode.window.registerTreeDataProvider("magik.sessions", sessionsTree);
  vscode.window.registerTreeDataProvider("magik.classBrowser", classBrowser);

  context.subscriptions.push(
    vscode.debug.registerDebugAdapterDescriptorFactory("magik", new MagikDebugAdapterFactory(sessions)),
    vscode.debug.registerDebugConfigurationProvider("magik", new MagikDebugConfigurationProvider()),
  );

  const reindex = async (): Promise<void> => {
    const config = readConfig();
    const roots = [...(vscode.workspace.workspaceFolders ?? []).map((folder) => folder.uri.fsPath), ...config.productPaths];
    indexer.indexRoots({ roots, exclude: config.indexExclude });
    const loaded = await loadCodeGraphyGraph({
      enabled: config.codegraphyEnabled,
      cliPath: config.codegraphyCliPath,
      graphFile: config.codegraphyGraphFile || undefined,
      workspaceRoots: roots,
    });
    codegraphyGraph = loaded.graph;
    classBrowser.refresh();
  };

  await reindex();

  const pickProfile = async (): Promise<SessionProfile | undefined> => {
    const config = readConfig();
    if (config.sessionProfiles.length === 0) {
      const open = "Open Settings";
      const choice = await vscode.window.showWarningMessage("No magik.sessionProfiles configured.", open);
      if (choice === open) {
        await vscode.commands.executeCommand("workbench.action.openSettings", "magik.sessionProfiles");
      }
      return undefined;
    }
    if (config.defaultSessionProfile) {
      const preferred = config.sessionProfiles.find((profile) => profile.name === config.defaultSessionProfile);
      if (preferred) {
        return preferred;
      }
    }
    const picked = await vscode.window.showQuickPick(
      config.sessionProfiles.map((profile) => ({ label: profile.name, description: profile.kind ?? "alias", profile })),
      { title: "Start Magik session" },
    );
    return picked?.profile;
  };

  const register = (command: string, callback: (...args: unknown[]) => unknown): void => {
    context.subscriptions.push(vscode.commands.registerCommand(command, callback));
  };

  const currentSymbol = (): string => {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      return "";
    }
    const range = editor.document.getWordRangeAtPosition(editor.selection.active, /[:|]?[A-Za-z_!][\w!?|:]*/);
    return range ? editor.document.getText(range) : "";
  };

  register("magik.startSession", async () => {
    const profile = await pickProfile();
    if (profile) {
      await sessions.start(profile);
    }
  });
  register("magik.stopSession", (id?: unknown) => sessions.stop(typeof id === "string" ? id : undefined));
  register("magik.restartSession", async (id?: unknown) => {
    await sessions.restart(typeof id === "string" ? id : undefined);
  });
  register("magik.selectActiveSession", async (id?: unknown) => {
    if (typeof id === "string") {
      sessions.setActive(id);
      sessions.focus(id);
      return;
    }
    const picked = await vscode.window.showQuickPick(
      sessions.list().map((session) => ({ label: session.name, description: session.status, id: session.id })),
      { title: "Active Magik session" },
    );
    if (picked) {
      sessions.setActive(picked.id);
      sessions.focus(picked.id);
    }
  });
  register("magik.focusSession", () => sessions.focus());
  register("magik.openSessionSettings", () => vscode.commands.executeCommand("workbench.action.openSettings", "magik.sessionProfiles"));
  register("magik.transmitMethod", () => transmitter.transmitMethod());
  register("magik.transmitMethodOrBlock", () => transmitter.transmitMethod());
  register("magik.transmitRegion", () => transmitter.transmitRegion());
  register("magik.transmitBuffer", () => transmitter.transmitBuffer());
  register("magik.transmitLine", () => transmitter.transmitLine());
  register("magik.startAliasSession", async (aliasName?: unknown, aliasFile?: unknown) => {
    if (typeof aliasName !== "string" || typeof aliasFile !== "string") {
      return;
    }
    const folder = aliasFile.replace(/\\/g, "/").split("/").slice(0, -1).join("/");
    const environmentBat = `${folder}/environment.bat`;
    await sessions.start({
      name: aliasName,
      kind: "alias",
      aliasName,
      aliasFile,
      envScript: environmentBat,
      executable: "runalias",
      cli: true,
    });
  });
  register("magik.indentFile", async () => {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      return;
    }
    const formatted = indentDocument(editor.document);
    await editor.edit((builder) => builder.replace(new vscode.Range(editor.document.positionAt(0), editor.document.positionAt(editor.document.getText().length)), formatted));
  });
  register("magik.indentMethod", async () => {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      return;
    }
    const start = editor.selection.isEmpty ? 1 : editor.selection.start.line + 1;
    const end = editor.selection.isEmpty ? editor.document.lineCount : editor.selection.end.line + 1;
    const formatted = indentDocument(editor.document, start, end);
    await editor.edit((builder) => builder.replace(new vscode.Range(editor.document.positionAt(0), editor.document.positionAt(editor.document.getText().length)), formatted));
  });
  register("magik.formatMethod", async () => {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      return;
    }
    const start = editor.selection.isEmpty ? 1 : editor.selection.start.line + 1;
    const end = editor.selection.isEmpty ? editor.document.lineCount : editor.selection.end.line + 1;
    const formatted = formatDocument(editor.document, start, end);
    await editor.edit((builder) => builder.replace(new vscode.Range(editor.document.positionAt(0), editor.document.positionAt(editor.document.getText().length)), formatted));
  });
  register("magik.loadFile", () => transmitter.loadFile());
  register("magik.loadModule", () => transmitter.loadModule());
  register("magik.interruptSession", () => sessions.interrupt());
  register("magik.inspectSymbol", () => transmitter.inspectSymbol());
  register("magik.showTraceback", () => transmitter.showTraceback());
  register("magik.traceMethod", () => transmitter.traceMethod(true));
  register("magik.untraceMethod", () => transmitter.traceMethod(false));
  register("magik.toggleTrace", () => transmitter.toggleTrace());
  register("magik.apropos", () => transmitter.apropos());
  register("magik.reloadModifiedModules", () => transmitter.reloadModifiedModules());
  register("magik.methodFinder", async () => {
    const editor = vscode.window.activeTextEditor;
    const word = editor?.document.getWordRangeAtPosition(editor.selection.active);
    await methodFinder.search(word && editor ? editor.document.getText(word) : "");
  });
  register("magik.openClassBrowser", async () => {
    await vscode.commands.executeCommand("magik.classBrowser.focus");
    const editor = vscode.window.activeTextEditor;
    const word = editor?.document.getWordRangeAtPosition(editor.selection.active);
    await methodFinder.search(word && editor ? editor.document.getText(word) : "");
  });
  register("magik.openMethodFinderPanel", () => methodFinder.openPanel());
  register("magik.reindexWorkspace", async () => {
    await reindex();
    void vscode.window.showInformationMessage("Magik workspace index refreshed.");
  });
  register("magik.goToDefinition", () => vscode.commands.executeCommand("editor.action.revealDefinition"));
  register("magik.jumpToDefinition", async () => {
    if (await methodFinder.jumpToLastHit()) {
      return;
    }
    await vscode.commands.executeCommand("editor.action.revealDefinition");
  });
  register("magik.insertPragma", async () => {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      return;
    }
    const edit = insertOrUpdatePragma(editor.document.getText(), editor.selection.active.line + 1);
    if (!edit) {
      void vscode.window.showWarningMessage("Place the cursor inside a method to insert or update a _pragma.");
      return;
    }
    await editor.edit((builder) => {
      const start = new vscode.Position(edit.startLine - 1, 0);
      const endLine = editor.document.lineAt(edit.endLine - 1);
      builder.replace(new vscode.Range(start, endLine.range.end), edit.newText);
    });
  });
  register("magik.commandPresets", async () => {
    const picked = await vscode.window.showQuickPick(
      MAGIK_COMMAND_PRESETS.map((preset) => ({ label: preset.label, description: preset.description, preset })),
      { title: "Magik session commands" },
    );
    if (picked) {
      transmitter.sendPreset(picked.preset.build(currentSymbol()));
    }
  });
  register("magik.scaffoldExemplar", async () => {
    const name = await vscode.window.showInputBox({ title: "Exemplar name", prompt: "def_slotted_exemplar name" });
    if (!name) {
      return;
    }
    const editor = vscode.window.activeTextEditor;
    const text = scaffoldExemplar({ name });
    if (editor) {
      await editor.edit((builder) => builder.insert(editor.selection.active, text));
    } else {
      const document = await vscode.workspace.openTextDocument({ language: "magik", content: text });
      await vscode.window.showTextDocument(document);
    }
  });
  register("magik.scaffoldMethod", async () => {
    const owner = await vscode.window.showInputBox({ title: "Receiver exemplar", prompt: "Method owner" });
    const name = owner ? await vscode.window.showInputBox({ title: "Method name" }) : undefined;
    if (!owner || !name) {
      return;
    }
    const editor = vscode.window.activeTextEditor;
    const text = scaffoldMethod({ owner, name });
    if (editor) {
      await editor.edit((builder) => builder.insert(editor.selection.active, text));
    } else {
      const document = await vscode.workspace.openTextDocument({ language: "magik", content: text });
      await vscode.window.showTextDocument(document);
    }
  });
  register("magik.nextMethod", () => jumpMethod(1));
  register("magik.previousMethod", () => jumpMethod(-1));
  register("magik.showCallHierarchy", async () => {
    await vscode.commands.executeCommand("editor.showCallHierarchy");
  });
  register("magik.showCallGraph", async () => {
    await callGraphPanel.showForEditor(readConfig().callGraphDepth);
  });
  register("magik.findCallPath", async () => {
    await callGraphPanel.findPath();
  });
  register("magik.queryLiveRuntimeCalls", async () => {
    const editor = vscode.window.activeTextEditor;
    const target = editor
      ? prepareCallHierarchyTarget(indexer, editor.document.getText(), editor.document.uri.fsPath, editor.selection.active.line + 1, editor.selection.active.character + 1)
      : undefined;
    const className =
      target?.owner ??
      (await vscode.window.showInputBox({ title: "Exemplar / mixin name", prompt: "Runtime class to inspect" })) ??
      "";
    const methodName =
      target?.name ??
      (await vscode.window.showInputBox({ title: "Method name", prompt: "Runtime method to inspect", value: currentSymbol() })) ??
      "";
    if (!sessions.getActive()) {
      void vscode.window.showWarningMessage("Start a Magik session to query live method senders and hierarchy.");
      return;
    }
    const result = await sessions.evaluate(buildLiveRuntimeQuery({ className, methodName }), 6000);
    const parsed = parseLiveRuntimeOutput(result.output);
    const document = await vscode.workspace.openTextDocument({
      language: "magik",
      content: `${formatLiveRuntimeResult(parsed)}\n\n# Session output\n${result.output}`,
    });
    await vscode.window.showTextDocument(document, { preview: true });
  });
  register("magik.toggleEmacsKeybindings", async () => {
    const config = vscode.workspace.getConfiguration("magik");
    const enabled = config.get<boolean>("emacsKeybindings.enabled", true);
    await config.update("emacsKeybindings.enabled", !enabled, vscode.ConfigurationTarget.Global);
  });

  context.subscriptions.push(
    vscode.workspace.onDidSaveTextDocument((document) => {
      if (
        document.languageId === "magik" ||
        document.languageId === "magik-msg" ||
        document.fileName.endsWith("module.def") ||
        document.fileName.endsWith("product.def") ||
        document.fileName.toLowerCase().endsWith(".msg")
      ) {
        void reindex();
      }
    }),
  );
}

export function deactivate(): void {
  // Sessions are owned by VS Code terminals and shut down with the window.
}

function jumpMethod(direction: 1 | -1): void {
  const editor = vscode.window.activeTextEditor;
  if (!editor) {
    return;
  }
  const ranges = methodRanges(editor.document.getText());
  const line = editor.selection.active.line + 1;
  const target =
    direction === 1 ? ranges.find((range) => range.startLine > line) : [...ranges].reverse().find((range) => range.startLine < line);
  if (!target) {
    return;
  }
  const position = new vscode.Position(target.startLine - 1, 0);
  editor.selection = new vscode.Selection(position, position);
  editor.revealRange(new vscode.Range(position, position));
}
