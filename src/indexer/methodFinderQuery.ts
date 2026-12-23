import type { WorkspaceIndexer } from "./workspaceIndexer";
import type { IndexedDefinition, MethodFinderHit, MethodFinderQuery } from "./types";

const FLAG_MAP: Record<string, string> = {
  "*b": "basic",
  "*a": "advanced",
  "*s": "subclassable",
  "*r": "redefinable",
  "*d": "debug",
  "*dp": "deprecated",
  "*rs": "restricted",
};

/**
 * Parse Class Browser style queries such as `item.aspect *dp *loc`.
 */
export function parseMethodFinderInput(input: string): MethodFinderQuery {
  const tokens = input.trim().split(/\s+/).filter(Boolean);
  const query: MethodFinderQuery = { classifyLevels: [], topics: [] };
  const textParts: string[] = [];

  for (const token of tokens) {
    const lower = token.toLowerCase();
    if (FLAG_MAP[lower]) {
      query.classifyLevels?.push(FLAG_MAP[lower] ?? lower);
      continue;
    }
    if (lower === "*loc") {
      query.inheritance = "local";
      continue;
    }
    if (lower === "*obj") {
      query.includeObject = true;
      query.inheritance = "all";
      continue;
    }
    textParts.push(token);
  }

  const text = textParts.join(" ");
  query.text = text;
  if (text.includes(".")) {
    const [className, methodName] = text.split(".", 2);
    query.className = className || undefined;
    query.methodName = methodName || undefined;
  } else if (text.startsWith(":")) {
    query.className = text.slice(1);
  } else if (text.length > 0) {
    query.methodName = text;
  }
  return query;
}

function matchesPattern(value: string, pattern: string | undefined, regex: boolean): boolean {
  if (!pattern) {
    return true;
  }
  if (regex) {
    try {
      return new RegExp(pattern, "i").test(value);
    } catch {
      return value.toLowerCase().includes(pattern.toLowerCase());
    }
  }
  return value.toLowerCase().includes(pattern.toLowerCase());
}

function toHit(definition: IndexedDefinition): MethodFinderHit {
  return {
    className: definition.owner ?? definition.name,
    methodName: definition.kind === "method" ? definition.name : definition.name,
    owner: definition.owner,
    filePath: definition.filePath,
    line: definition.range.startLine,
    pragma: definition.pragma,
    docs: definition.docs,
    moduleName: definition.moduleName,
    productName: definition.productName,
    packageName: definition.packageName,
    parameters: definition.parameters.map((parameter) => parameter.name),
    source: "workspace",
  };
}

/**
 * Filter the workspace index using Method Finder / Class Browser criteria.
 */
export function queryWorkspaceIndex(indexer: WorkspaceIndexer, query: MethodFinderQuery): MethodFinderHit[] {
  const snapshot = indexer.getSnapshot();
  const maxResults = query.maxResults ?? 200;
  const classFilter = query.className?.toLowerCase();
  const allowedClasses = new Set<string>();

  if (classFilter) {
    allowedClasses.add(classFilter);
    if (query.inheritance !== "local") {
      for (const parent of indexer.parentsOf(classFilter)) {
        if (parent === "object" && !query.includeObject) {
          continue;
        }
        allowedClasses.add(parent);
      }
    }
  }

  const hits: MethodFinderHit[] = [];
  for (const definition of snapshot.definitions) {
    if (definition.kind !== "method" && definition.kind !== "exemplar" && definition.kind !== "mixin") {
      continue;
    }
    if (query.moduleName && definition.moduleName !== query.moduleName) {
      continue;
    }
    if (query.classifyLevels && query.classifyLevels.length > 0) {
      const level = definition.pragma?.classifyLevel?.toLowerCase();
      if (!level || !query.classifyLevels.map((item) => item.toLowerCase()).includes(level)) {
        continue;
      }
    }
    if (query.topics && query.topics.length > 0) {
      const topics = (definition.pragma?.topics ?? []).map((topic) => topic.toLowerCase());
      if (!query.topics.some((topic) => topics.includes(topic.toLowerCase()))) {
        continue;
      }
    }

    if (definition.kind === "method") {
      const owner = (definition.owner ?? "").toLowerCase();
      if (classFilter && query.inheritance === "local" && owner !== classFilter) {
        continue;
      }
      if (classFilter && query.inheritance !== "local" && allowedClasses.size > 0 && !allowedClasses.has(owner) && !owner.includes(classFilter)) {
        continue;
      }
      if (!matchesPattern(definition.name, query.methodName, Boolean(query.regex))) {
        continue;
      }
      if (!query.methodName && query.text && !query.className) {
        const haystack = `${definition.owner ?? ""}.${definition.name}`;
        if (!matchesPattern(haystack, query.text, Boolean(query.regex))) {
          continue;
        }
      }
      hits.push(toHit(definition));
    } else if (!query.methodName && matchesPattern(definition.name, query.className ?? query.text, Boolean(query.regex))) {
      hits.push({
        ...toHit(definition),
        className: definition.name,
        methodName: "",
      });
    }

    if (hits.length >= maxResults) {
      break;
    }
  }

  return hits;
}

export function mergeMethodFinderHits(workspaceHits: MethodFinderHit[], liveHits: MethodFinderHit[], maxResults = 200): MethodFinderHit[] {
  const seen = new Set<string>();
  const merged: MethodFinderHit[] = [];
  for (const hit of [...liveHits, ...workspaceHits]) {
    const key = `${hit.className.toLowerCase()}.${hit.methodName.toLowerCase()}@${hit.filePath ?? ""}:${hit.line ?? 0}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    merged.push(hit);
    if (merged.length >= maxResults) {
      break;
    }
  }
  return merged;
}
