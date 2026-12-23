import type { MagikDefinition, PragmaInfo, SourceRange } from "../language/parser";
import type { MagikCallKind } from "../language/callExtractor";
import type { MsgEntry, MsgMetadata } from "../language/msgParser";
import type { LoadList, ModuleDef, ProductDef } from "./defFileParser";

export interface IndexedDefinition extends MagikDefinition {
  filePath: string;
  moduleName?: string;
  productName?: string;
}

export interface IndexedCall {
  kind: MagikCallKind;
  name: string;
  receiver?: string;
  range: SourceRange;
  filePath: string;
  callerKind: "method" | "proc" | "slotAccess" | "global" | "exemplar" | "mixin";
  callerName: string;
  callerOwner?: string;
  callerRange: SourceRange;
}

export interface IndexedMsgFile {
  filePath: string;
  metadata: MsgMetadata;
  entries: MsgEntry[];
}

export interface WorkspaceIndexSnapshot {
  definitions: IndexedDefinition[];
  modules: ModuleDef[];
  products: ProductDef[];
  loadLists: LoadList[];
  files: string[];
  calls: IndexedCall[];
  messages: IndexedMsgFile[];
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
  return { definitions: [], modules: [], products: [], loadLists: [], files: [], calls: [], messages: [] };
}
