import * as fs from "node:fs";
import * as path from "node:path";
import { parseMagik } from "../language/parser";
import { findNearestModuleDef, parseLoadList, parseModuleDef, parseProductDef } from "./defFileParser";
import { emptySnapshot, type IndexedDefinition, type WorkspaceIndexSnapshot } from "./types";

const MAGIK_FILE = /\.magik$/i;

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
      if (!MAGIK_FILE.test(filePath) || !fs.existsSync(filePath)) {
        continue;
      }
      this.addMagikFile(filePath, fs.readFileSync(filePath, "utf8"), snapshot);
    }

    this.snapshot = snapshot;
    return snapshot;
  }

  updateMagikFile(filePath: string, source: string): void {
    this.snapshot.definitions = this.snapshot.definitions.filter((definition) => definition.filePath !== filePath);
    this.addMagikFile(filePath, source, this.snapshot);
    if (!this.snapshot.files.includes(filePath)) {
      this.snapshot.files.push(filePath);
    }
  }

  removeFile(filePath: string): void {
    this.snapshot.definitions = this.snapshot.definitions.filter((definition) => definition.filePath !== filePath);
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
  }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
