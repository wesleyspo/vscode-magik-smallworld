import type { MagikDefinition, PragmaInfo } from "../language/parser";
import type { LoadList, ModuleDef, ProductDef } from "./defFileParser";

export interface IndexedDefinition extends MagikDefinition {
  filePath: string;
  moduleName?: string;
  productName?: string;
}

export interface WorkspaceIndexSnapshot {
  definitions: IndexedDefinition[];
  modules: ModuleDef[];
  products: ProductDef[];
  loadLists: LoadList[];
  files: string[];
}

export interface MethodFinderQuery {
  text?: string;
  className?: string;
  methodName?: string;
  regex?: boolean;
  classifyLevels?: string[];
  topics?: string[];
  moduleName?: string;
  inheritance?: "local" | "parents" | "all";
  includeObject?: boolean;
  maxResults?: number;
}

export interface MethodFinderHit {
  className: string;
  methodName: string;
  owner?: string;
  filePath?: string;
  line?: number;
  pragma?: PragmaInfo;
  docs?: string[];
  moduleName?: string;
  productName?: string;
  packageName?: string;
  parameters?: string[];
  source: "workspace" | "live";
}

export function emptySnapshot(): WorkspaceIndexSnapshot {
  return { definitions: [], modules: [], products: [], loadLists: [], files: [] };
}
