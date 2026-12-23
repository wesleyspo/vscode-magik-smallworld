export interface LiveRuntimeQuery {
  className?: string;
  methodName?: string;
}

export interface LiveRuntimeMethod {
  className: string;
  methodName: string;
  source?: string;
}

export interface LiveRuntimeResult {
  methods: LiveRuntimeMethod[];
  inheritance: string[];
  senders: LiveRuntimeMethod[];
  raw: string;
}

function escapeMagik(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

/**
 * Magik snippet that inspects runtime method definitions, the inheritance chain,
 * and senders via method_finder when that helper is present in the image.
 */
export function buildLiveRuntimeQuery(query: LiveRuntimeQuery): string {
  const className = query.className ?? "";
  const methodName = query.methodName ?? "";
  return [
    "_block",
    `\t_local cls_name << "${escapeMagik(className)}"`,
    `\t_local meth_name << "${escapeMagik(methodName)}"`,
    "\twrite(\"MAGIK_RUNTIME_BEGIN\")",
    "\t_if cls_name.length > 0",
    "\t_then",
    "\t\t_local cls << system.slot(cls_name.as_symbol())",
    "\t\t_if cls _isnt _unset",
    "\t\t_then",
    "\t\t\twrite(\"INHERIT\", cls_name)",
    "\t\t\t_for p _over cls.parents",
    "\t\t\t_loop",
    "\t\t\t\twrite(\"INHERIT\", p.name)",
    "\t\t\t_endloop",
    "\t\t\t_if meth_name.length > 0 _andif cls.method?(meth_name.as_symbol())",
    "\t\t\t_then",
    "\t\t\t\twrite(\"METHOD\", cls_name, meth_name)",
    "\t\t\t_endif",
    "\t\t_endif",
    "\t_endif",
    "\t_if meth_name.length > 0",
    "\t_then",
    "\t\t_for m _over method_finder.methods()",
    "\t\t_loop",
    "\t\t\t_local label << m.full_name.string",
    "\t\t\t_if label.matches?(meth_name)",
    "\t\t\t_then",
    "\t\t\t\twrite(\"SENDER\", label)",
    "\t\t\t_endif",
    "\t\t_endloop",
    "\t_endif",
    "\twrite(\"MAGIK_RUNTIME_END\")",
    "_endblock",
    "$",
  ].join("\n");
}

export function parseLiveRuntimeOutput(output: string): LiveRuntimeResult {
  const methods: LiveRuntimeMethod[] = [];
  const inheritance: string[] = [];
  const senders: LiveRuntimeMethod[] = [];
  for (const rawLine of output.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.startsWith("INHERIT ")) {
      const name = line.slice("INHERIT ".length).trim();
      if (name) {
        inheritance.push(name);
      }
      continue;
    }
    if (line.startsWith("METHOD ")) {
      const parts = line.slice("METHOD ".length).trim().split(/\s+/);
      methods.push({ className: parts[0] ?? "", methodName: parts[1] ?? "", source: "live" });
      continue;
    }
    if (line.startsWith("SENDER ")) {
      const label = line.slice("SENDER ".length).trim();
      const dotted = /^([A-Za-z_!][\w!?]*)\.([A-Za-z_!][\w!?]*)$/.exec(label);
      if (dotted) {
        senders.push({ className: dotted[1] ?? "", methodName: dotted[2] ?? "", source: "live" });
      } else if (label) {
        senders.push({ className: "", methodName: label, source: "live" });
      }
    }
  }
  return { methods, inheritance, senders, raw: output };
}

export function formatLiveRuntimeResult(result: LiveRuntimeResult): string {
  const lines = [
    "Live Magik runtime introspection",
    "",
    "Methods:",
    ...(result.methods.length > 0 ? result.methods.map((item) => `  ${item.className}.${item.methodName}`) : ["  (none reported)"]),
    "",
    "Inheritance:",
    ...(result.inheritance.length > 0 ? result.inheritance.map((item) => `  ${item}`) : ["  (none reported)"]),
    "",
    "Senders:",
    ...(result.senders.length > 0 ? result.senders.map((item) => `  ${item.className ? `${item.className}.` : ""}${item.methodName}`) : ["  (none reported)"]),
  ];
  return lines.join("\n");
}
