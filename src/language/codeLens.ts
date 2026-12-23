import { parseMagik } from "./parser";

export type MagikLensAction = "compile" | "references" | "hierarchy" | "trace" | "callHierarchy" | "callGraph";

export interface MagikCodeLens {
  line: number;
  title: string;
  action: MagikLensAction;
  symbol: string;
  owner?: string;
}

const ACTION_TITLES: Record<MagikLensAction, string> = {
  compile: "Compile",
  references: "References",
  hierarchy: "Hierarchy",
  trace: "Trace",
  callHierarchy: "Call Hierarchy",
  callGraph: "Call Graph",
};

/**
 * Collect CodeLens actions for methods, exemplars, and mixins.
 * Pure helper so unit tests can run without the VS Code host.
 */
export function collectMagikCodeLenses(source: string): MagikCodeLens[] {
  const parsed = parseMagik(source);
  const lenses: MagikCodeLens[] = [];

  for (const definition of parsed.definitions) {
    if (definition.kind === "method") {
      const symbol = definition.owner ? `${definition.owner}.${definition.name}` : definition.name;
      for (const action of ["compile", "references", "hierarchy", "trace", "callHierarchy", "callGraph"] as MagikLensAction[]) {
        lenses.push({
          line: definition.range.startLine,
          title: ACTION_TITLES[action],
          action,
          symbol,
          owner: definition.owner,
        });
      }
      continue;
    }
    if (definition.kind === "exemplar" || definition.kind === "mixin") {
      for (const action of ["compile", "references", "hierarchy"] as MagikLensAction[]) {
        lenses.push({
          line: definition.range.startLine,
          title: ACTION_TITLES[action],
          action,
          symbol: definition.name,
        });
      }
    }
  }

  return lenses;
}
