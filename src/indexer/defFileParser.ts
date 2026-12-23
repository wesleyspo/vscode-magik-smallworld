export interface ModuleDef {
  name: string;
  description?: string;
  version?: string;
  requires: string[];
  filePath: string;
}

export interface ProductDef {
  name: string;
  title?: string;
  version?: string;
  modules: string[];
  filePath: string;
}

export interface LoadList {
  files: string[];
  filePath: string;
}

function stripComment(line: string): string {
  const hash = line.indexOf("#");
  return (hash >= 0 ? line.slice(0, hash) : line).trim();
}

/**
 * Parse Smallworld `module.def` files. Both `module name` headers and bare names are accepted.
 */
export function parseModuleDef(source: string, filePath: string): ModuleDef {
  const lines = source.replace(/\r\n/g, "\n").split("\n").map(stripComment).filter(Boolean);
  const result: ModuleDef = { name: "", requires: [], filePath };
  let section: "requires" | undefined;

  for (const line of lines) {
    const lower = line.toLowerCase();
    if (lower === "end") {
      section = undefined;
      continue;
    }
    if (lower.startsWith("module ")) {
      result.name = line.slice(7).trim();
      continue;
    }
    if (!result.name && !line.includes("\t") && !line.includes(" ")) {
      result.name = line;
      continue;
    }
    if (lower === "requires") {
      section = "requires";
      continue;
    }
    if (section === "requires") {
      result.requires.push(line.split(/\s+/)[0] ?? line);
      continue;
    }
    const parts = line.split(/\s+/);
    const key = (parts[0] ?? "").toLowerCase();
    const value = line.slice(parts[0]?.length ?? 0).trim().replace(/^"|"$/g, "");
    if (key === "description") {
      result.description = value;
    } else if (key === "version") {
      result.version = value;
    } else if (!result.name) {
      result.name = parts[0] ?? "";
    }
  }

  return result;
}

export function parseProductDef(source: string, filePath: string): ProductDef {
  const lines = source.replace(/\r\n/g, "\n").split("\n").map(stripComment).filter(Boolean);
  const result: ProductDef = { name: "", modules: [], filePath };
  let section: "modules" | undefined;

  for (const line of lines) {
    const lower = line.toLowerCase();
    if (lower === "end") {
      section = undefined;
      continue;
    }
    if (lower.startsWith("product ")) {
      result.name = line.slice(8).trim();
      continue;
    }
    if (!result.name && !/\s/.test(line)) {
      result.name = line;
      continue;
    }
    if (lower === "modules") {
      section = "modules";
      continue;
    }
    if (section === "modules") {
      result.modules.push(line.split(/\s+/)[0] ?? line);
      continue;
    }
    const parts = line.split(/\s+/);
    const key = (parts[0] ?? "").toLowerCase();
    const value = line.slice(parts[0]?.length ?? 0).trim().replace(/^"|"$/g, "");
    if (key === "title") {
      result.title = value;
    } else if (key === "version") {
      result.version = value;
    } else if (!result.name) {
      result.name = parts[0] ?? "";
    }
  }

  return result;
}

export function parseLoadList(source: string, filePath: string): LoadList {
  const files = source
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map(stripComment)
    .filter((line) => line.length > 0 && !line.startsWith("#"));
  return { files, filePath };
}

export function findNearestModuleDef(filePath: string, moduleDefs: ModuleDef[]): ModuleDef | undefined {
  const normalized = filePath.replace(/\\/g, "/");
  let best: ModuleDef | undefined;
  let bestLength = -1;
  for (const moduleDef of moduleDefs) {
    const dir = moduleDef.filePath.replace(/\\/g, "/").replace(/\/module\.def$/i, "");
    if (normalized.startsWith(dir) && dir.length > bestLength) {
      best = moduleDef;
      bestLength = dir.length;
    }
  }
  return best;
}
