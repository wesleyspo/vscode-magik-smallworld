export interface ExemplarWizardInput {
  name: string;
  slots?: string[];
  parents?: string[];
  topic?: string;
}

export interface MethodWizardInput {
  owner: string;
  name: string;
  parameters?: string[];
  topic?: string;
  privateMethod?: boolean;
}

export function scaffoldExemplar(input: ExemplarWizardInput): string {
  const slots = (input.slots && input.slots.length > 0 ? input.slots : ["name"]).map((slot) => `\t\t{:${slot}, _unset}`).join(",\n");
  const parents = (input.parents ?? []).map((parent) => `:${parent}`).join(", ");
  const topic = input.topic ?? "custom";
  return [
    `## ${input.name} exemplar.`,
    `_pragma(classify_level=basic, topic={${topic}})`,
    `def_slotted_exemplar(:${input.name},`,
    "\t{",
    slots,
    `\t}, {${parents}})`,
    "$",
    "",
  ].join("\n");
}

export function scaffoldMethod(input: MethodWizardInput): string {
  const params = (input.parameters ?? []).join(", ");
  const topic = input.topic ?? "custom";
  const visibility = input.privateMethod ? "_private " : "";
  const classify = input.privateMethod ? "restricted" : "basic";
  return [
    `## ${input.owner}.${input.name}()`,
    `_pragma(classify_level=${classify}, topic={${topic}})`,
    `${visibility}_method ${input.owner}.${input.name}(${params})`,
    "\t_return _self",
    "_endmethod",
    "$",
    "",
  ].join("\n");
}
