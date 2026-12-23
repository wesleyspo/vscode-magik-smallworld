import * as fs from "node:fs";
import * as path from "node:path";
import { extractFileCalls } from "../language/callExtractor";
import { parseMsgFile } from "../language/msgParser";
import { parseMagik } from "../language/parser";
import { findNearestModuleDef, parseLoadList, parseModuleDef, parseProductDef } from "./defFileParser";
import { emptySnapshot, type IndexedCall, type IndexedDefinition, type WorkspaceIndexSnapshot } from "./types";

const MAGIK_FILE = /\.magik$/i;
const MSG_FILE = /\.msg$/i;

export interface IndexerOptions {
  roots: string[];
  exclude?: string[];
}

function shouldExclude(filePath: string, exclude: string[]): boolean {
  const normalized = filePath.replace(/\\/g, "/");
  return exclude.some((pattern) => {
    const simplified = pattern.replace(/\*\*/g, "").replace(/\*/g, "");
    return simplified.length > 0 && normalized.includes(simplified.replace(/\/$/, ""));
  });
}

function walk(root: string, exclude: string[], files: string[]): void {
  if (!fs.existsSync(root)) {
    return;
  }
  const stat = fs.statSync(root);
  if (stat.isFile()) {
    files.push(root);
    return;
  }
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    const full = path.join(root, entry.name);
    if (shouldExclude(full, exclude)) {
      continue;
    }
    if (entry.isDirectory()) {
      walk(full, exclude, files);
    } else if (entry.isFile()) {
      files.push(full);
    }
  }
}

function productNameForModule(moduleName: string | undefined, snapshot: WorkspaceIndexSnapshot): string | undefined {
  if (!moduleName) {
    return undefined;
  }
  return snapshot.products.find((product) => product.modules.includes(moduleName))?.name;
}

/**
 * In-memory Magik workspace index. Safe to unit test against fixture directories.
 */
export class WorkspaceIndexer {
  private snapshot: WorkspaceIndexSnapshot = emptySnapshot();

  getSnapshot(): WorkspaceIndexSnapshot {
    return this.snapshot;
  }

  clear(): void {
    this.snapshot = emptySnapshot();
  }

  indexRoots(options: IndexerOptions): WorkspaceIndexSnapshot {
    const exclude = options.exclude ?? ["node_modules", ".git"];
    const files: string[] = [];
    for (const root of options.roots) {
      walk(root, exclude, files);
    }
    return this.indexFiles(files);
  }

  indexFiles(files: string[]): WorkspaceIndexSnapshot {
    const snapshot = emptySnapshot();
    snapshot.files = [...files];

    for (const filePath of files) {
      const base = path.basename(filePath).toLowerCase();
      if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
        continue;
      }
      const source = fs.readFileSync(filePath, "utf8");
      if (base === "module.def") {
        snapshot.modules.push(parseModuleDef(source, filePath));
      } else if (base === "product.def") {
        snapshot.products.push(parseProductDef(source, filePath));
      } else if (base === "load_list.txt") {
        snapshot.loadLists.push(parseLoadList(source, filePath));
      }
    }

    for (const filePath of files) {
      if (!fs.existsSync(filePath)) {
        continue;
      }
      if (MAGIK_FILE.test(filePath)) {
        this.addMagikFile(filePath, fs.readFileSync(filePath, "utf8"), snapshot);
      } else if (MSG_FILE.test(filePath)) {
        this.addMsgFile(filePath, fs.readFileSync(filePath, "utf8"), snapshot);
      }
    }

    this.snapshot = snapshot;
    return snapshot;
  }

  updateMagikFile(filePath: string, source: string): void {
    this.snapshot.definitions = this.snapshot.definitions.filter((definition) => definition.filePath !== filePath);
    this.snapshot.calls = this.snapshot.calls.filter((call) => call.filePath !== filePath);
    this.addMagikFile(filePath, source, this.snapshot);
    if (!this.snapshot.files.includes(filePath)) {
      this.snapshot.files.push(filePath);
    }
  }

  updateMsgFile(filePath: string, source: string): void {
    this.snapshot.messages = this.snapshot.messages.filter((file) => file.filePath !== filePath);
    this.addMsgFile(filePath, source, this.snapshot);
    if (!this.snapshot.files.includes(filePath)) {
      this.snapshot.files.push(filePath);
    }
  }

  removeFile(filePath: string): void {
    this.snapshot.definitions = this.snapshot.definitions.filter((definition) => definition.filePath !== filePath);
    this.snapshot.calls = this.snapshot.calls.filter((call) => call.filePath !== filePath);
    this.snapshot.messages = this.snapshot.messages.filter((file) => file.filePath !== filePath);
    this.snapshot.files = this.snapshot.files.filter((file) => file !== filePath);
  }

  findDefinitions(name: string, owner?: string): IndexedDefinition[] {
    const needle = name.toLowerCase();
    return this.snapshot.definitions.filter((definition) => {
      if (definition.kind === "pragma" || definition.kind === "package") {
        return false;
      }
      const matchesName = definition.name.toLowerCase() === needle;
      const matchesOwner = owner ? (definition.owner ?? "").toLowerCase() === owner.toLowerCase() || definition.name.toLowerCase() === owner.toLowerCase() : true;
      if (owner && definition.kind === "method") {
        return matchesName && (definition.owner ?? "").toLowerCase() === owner.toLowerCase();
      }
      if (owner && (definition.kind === "exemplar" || definition.kind === "mixin")) {
        return matchesName && definition.name.toLowerCase() === owner.toLowerCase();
      }
      return matchesName && matchesOwner;
    });
  }

  findReferences(name: string): IndexedDefinition[] {
    const needle = name.toLowerCase();
    const hits: IndexedDefinition[] = [];
    for (const filePath of this.snapshot.files.filter((file) => MAGIK_FILE.test(file))) {
      if (!fs.existsSync(filePath)) {
        continue;
      }
      const source = fs.readFileSync(filePath, "utf8");
      const lines = source.split(/\r?\n/);
      lines.forEach((line, index) => {
        const regex = new RegExp(`\\b${escapeRegExp(name)}\\b`, "i");
        if (regex.test(line) && !line.trim().startsWith("#")) {
          hits.push({
            kind: "method",
            name,
            parents: [],
            slots: [],
            parameters: [],
            docs: [],
            range: { startLine: index + 1, endLine: index + 1, startColumn: Math.max(1, line.toLowerCase().indexOf(needle) + 1), endColumn: 1 },
            filePath,
          });
        }
      });
    }
    return hits;
  }

  findMessage(key: string): Array<{ filePath: string; key: string; text: string; startLine: number; startColumn: number; endLine: number; language?: string }> {
    const needle = key.replace(/^:/, "").toLowerCase();
    const hits: Array<{ filePath: string; key: string; text: string; startLine: number; startColumn: number; endLine: number; language?: string }> = [];
    for (const file of this.snapshot.messages) {
      for (const entry of file.entries) {
        if (entry.key.toLowerCase() === needle) {
          hits.push({
            filePath: file.filePath,
            key: entry.key,
            text: entry.text,
            startLine: entry.startLine,
            startColumn: entry.startColumn,
            endLine: entry.endLine,
            language: file.metadata.language,
          });
        }
      }
    }
    return hits;
  }

  parentsOf(className: string): string[] {
    const seen = new Set<string>();
    const walkParents = (name: string): void => {
      const exemplars = this.snapshot.definitions.filter(
        (definition) => (definition.kind === "exemplar" || definition.kind === "mixin") && definition.name.toLowerCase() === name.toLowerCase(),
      );
      for (const exemplar of exemplars) {
        for (const parent of exemplar.parents) {
          if (!seen.has(parent.toLowerCase())) {
            seen.add(parent.toLowerCase());
            walkParents(parent);
          }
        }
      }
    };
    walkParents(className);
    return [...seen];
  }

  childrenOf(className: string): IndexedDefinition[] {
    return this.snapshot.definitions.filter(
      (definition) =>
        (definition.kind === "exemplar" || definition.kind === "mixin") &&
        definition.parents.some((parent) => parent.toLowerCase() === className.toLowerCase()),
    );
  }

  descendantsOf(className: string): string[] {
    const seen = new Set<string>();
    const walkChildren = (name: string): void => {
      for (const child of this.childrenOf(name)) {
        if (!seen.has(child.name.toLowerCase())) {
          seen.add(child.name.toLowerCase());
          walkChildren(child.name);
        }
      }
    };
    walkChildren(className);
    return [...seen];
  }

  resolveMethod(name: string, owner?: string): IndexedDefinition | undefined {
    if (owner) {
      const local = this.findDefinitions(name, owner).find((definition) => definition.kind === "method" || definition.kind === "slotAccess");
      if (local) {
        return local;
      }
      for (const parent of this.parentsOf(owner)) {
        const inherited = this.findDefinitions(name, parent).find((definition) => definition.kind === "method" || definition.kind === "slotAccess");
        if (inherited) {
          return inherited;
        }
      }
    }
    return (
      this.findDefinitions(name).find((definition) => definition.kind === "method" || definition.kind === "proc" || definition.kind === "slotAccess" || definition.kind === "global") ??
      undefined
    );
  }

  private addMagikFile(filePath: string, source: string, snapshot: WorkspaceIndexSnapshot): void {
    const parsed = parseMagik(source, filePath);
    const moduleDef = findNearestModuleDef(filePath, snapshot.modules);
    const productName = productNameForModule(moduleDef?.name, snapshot);
    for (const definition of parsed.definitions) {
      snapshot.definitions.push({
        ...definition,
        filePath,
        moduleName: moduleDef?.name,
        productName,
      });
    }
    for (const call of extractFileCalls(source, filePath)) {
      const indexed: IndexedCall = {
        kind: call.kind,
        name: call.name,
        receiver: call.receiver,
        range: call.range,
        filePath,
        callerKind: call.caller.kind,
        callerName: call.caller.name,
        callerOwner: call.caller.owner,
        callerRange: call.caller.range,
      };
      snapshot.calls.push(indexed);
    }
  }

  private addMsgFile(filePath: string, source: string, snapshot: WorkspaceIndexSnapshot): void {
    const parsed = parseMsgFile(source, filePath);
    snapshot.messages.push({
      filePath,
      metadata: parsed.metadata,
      entries: parsed.entries,
    });
  }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
