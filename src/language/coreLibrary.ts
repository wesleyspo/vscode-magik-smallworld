export interface CoreParameter {
  name: string;
  type?: string;
}

export interface CoreMethod {
  owner: string;
  name: string;
  parameters: CoreParameter[];
  returns?: string;
  classifyLevel?: string;
  topics?: string[];
  docs: string[];
}

export interface CoreExemplar {
  name: string;
  parents: string[];
  slots?: string[];
  docs: string[];
}

export interface CoreGlobal {
  name: string;
  parameters: CoreParameter[];
  returns?: string;
  docs: string[];
}

function method(
  owner: string,
  name: string,
  parameters: Array<string | CoreParameter>,
  docs: string,
  extras: Partial<CoreMethod> = {},
): CoreMethod {
  return {
    owner,
    name,
    parameters: parameters.map((parameter) => (typeof parameter === "string" ? { name: parameter } : parameter)),
    classifyLevel: extras.classifyLevel ?? "basic",
    topics: extras.topics ?? ["core"],
    docs: extras.docs ?? [docs],
    returns: extras.returns,
  };
}

export const CORE_EXEMPLARS: CoreExemplar[] = [
  { name: "object", parents: [], docs: ["Root of the Magik inheritance tree."] },
  { name: "rope", parents: ["object"], docs: ["Growable sequence used throughout Smallworld collections."] },
  { name: "simple_vector", parents: ["object"], docs: ["Fixed-length indexed sequence."] },
  { name: "hash_table", parents: ["object"], docs: ["Hashed mapping from keys to values."] },
  { name: "equality_hash_table", parents: ["hash_table"], docs: ["Hash table that compares keys with equality rather than identity."] },
  { name: "property_list", parents: ["object"], docs: ["Lightweight key/value list."] },
  { name: "set", parents: ["object"], docs: ["Unordered collection of unique elements."] },
  { name: "equality_set", parents: ["set"], docs: ["Set that compares elements with equality."] },
  { name: "rwo_set", parents: ["object"], docs: ["Real-world object collection bound to a datastore."] },
  { name: "rwo_record", parents: ["object"], docs: ["Real-world object record."] },
  { name: "ds_record", parents: ["object"], docs: ["Datastore record."] },
  { name: "gis_program_manager", parents: ["object"], docs: ["GIS application and session manager."] },
  { name: "sw_module_manager", parents: ["object"], docs: ["Loads and tracks Smallworld modules."] },
  { name: "sw_module", parents: ["object"], docs: ["Loaded Smallworld module."] },
  { name: "system", parents: ["object"], docs: ["Process and runtime services."] },
  { name: "char16_vector", parents: ["object"], docs: ["Unicode string / character vector."] },
  { name: "symbol", parents: ["object"], docs: ["Interned Magik symbol."] },
  { name: "integer", parents: ["object"], docs: ["Integer number."] },
  { name: "float", parents: ["object"], docs: ["Floating-point number."] },
  { name: "date_time", parents: ["object"], docs: ["Date and time value."] },
  { name: "condition", parents: ["object"], docs: ["Raised Magik condition."] },
  { name: "sw_regexp", parents: ["object"], docs: ["Compiled regular expression."] },
  { name: "external_text_input_stream", parents: ["object"], docs: ["Text input stream."] },
  { name: "external_text_output_stream", parents: ["object"], docs: ["Text output stream."] },
];

export const CORE_METHODS: CoreMethod[] = [
  method("object", "class_name", [], "Returns the exemplar name of the receiver.", { returns: "symbol" }),
  method("object", "print", [], "Prints a readable representation of the receiver."),
  method("object", "print_on", ["stream"], "Prints the receiver onto STREAM."),
  method("object", "is_kind_of?", ["exemplar"], "Returns true when the receiver inherits from EXEMPLAR.", { returns: "boolean" }),
  method("object", "slot", ["name"], "Returns the value of the named slot."),
  method("rope", "new", [], "Creates an empty rope.", { returns: "rope" }),
  method("rope", "add", ["element"], "Appends ELEMENT and returns the rope.", { returns: "rope" }),
  method("rope", "add_all", ["collection"], "Appends every element of COLLECTION.", { returns: "rope" }),
  method("rope", "size", [], "Returns the number of elements.", { returns: "integer" }),
  method("rope", "elements", [], "Returns an iterator over the rope elements."),
  method("rope", "includes?", ["element"], "Returns true when ELEMENT is present.", { returns: "boolean" }),
  method("simple_vector", "new", ["size"], "Creates a vector of SIZE elements.", { returns: "simple_vector" }),
  method("simple_vector", "size", [], "Returns the vector length.", { returns: "integer" }),
  method("simple_vector", "at", ["index"], "Returns the element at INDEX."),
  method("hash_table", "new", [], "Creates an empty hash table.", { returns: "hash_table" }),
  method("hash_table", "at", ["key"], "Returns the value stored for KEY."),
  method("hash_table", "at_put", ["key", "value"], "Stores VALUE under KEY."),
  method("hash_table", "includes_key?", ["key"], "Returns true when KEY is present.", { returns: "boolean" }),
  method("hash_table", "keys", [], "Returns the table keys."),
  method("hash_table", "fast_elements", [], "Iterates values without allocating a snapshot."),
  method("equality_hash_table", "new", [], "Creates an equality hash table.", { returns: "equality_hash_table" }),
  method("property_list", "new", [], "Creates an empty property list.", { returns: "property_list" }),
  method("property_list", "at", ["key"], "Returns the property value for KEY."),
  method("property_list", "at_put", ["key", "value"], "Stores VALUE under KEY."),
  method("set", "new", [], "Creates an empty set.", { returns: "set" }),
  method("set", "add", ["element"], "Adds ELEMENT to the set."),
  method("set", "includes?", ["element"], "Returns true when ELEMENT is a member.", { returns: "boolean" }),
  method("equality_set", "new", [], "Creates an equality set.", { returns: "equality_set" }),
  method("rwo_set", "elements", [], "Iterates real-world objects in the set."),
  method("rwo_set", "select", ["predicate"], "Returns objects matching PREDICATE."),
  method("rwo_record", "rwo_type", [], "Returns the real-world object type."),
  method("ds_record", "collection", [], "Returns the datastore collection that owns the record."),
  method("gis_program_manager", "cached_dataset", [], "Returns the current cached dataset when a GIS session is active."),
  method("gis_program_manager", "start", [], "Starts the GIS program manager."),
  method("sw_module_manager", "load_module", ["name"], "Loads or reloads the named module."),
  method("sw_module_manager", "modules", [], "Returns the loaded module table."),
  method("sw_module_manager", "reload_modified_modules", [], "Reloads modules whose sources changed."),
  method("sw_module", "name", [], "Returns the module name.", { returns: "symbol" }),
  method("sw_module", "load", [], "Loads the module sources into the image."),
  method("system", "gc", [], "Runs garbage collection."),
  method("system", "getenv", ["name"], "Returns the process environment value for NAME."),
  method("char16_vector", "size", [], "Returns the string length.", { returns: "integer" }),
  method("char16_vector", "matches?", ["pattern"], "Returns true when the string matches PATTERN.", { returns: "boolean" }),
  method("symbol", "string", [], "Returns the symbol as a string.", { returns: "char16_vector" }),
  method("integer", "even?", [], "Returns true when the integer is even.", { returns: "boolean" }),
  method("float", "sqrt", [], "Returns the square root.", { returns: "float" }),
  method("date_time", "now", [], "Returns the current date and time.", { returns: "date_time" }),
  method("condition", "report", [], "Reports the condition to the current output."),
  method("sw_regexp", "matches?", ["text"], "Returns true when TEXT matches the expression.", { returns: "boolean" }),
  method("external_text_input_stream", "get_line", [], "Reads the next line from the stream."),
  method("external_text_output_stream", "write", ["text"], "Writes TEXT to the stream."),
];

export const CORE_GLOBALS: CoreGlobal[] = [
  { name: "write", parameters: [{ name: "values" }], docs: ["Writes VALUES to the current output."] },
  { name: "show", parameters: [{ name: "object" }], docs: ["Shows OBJECT in a readable form."] },
  { name: "print", parameters: [{ name: "object" }], docs: ["Prints OBJECT."] },
  { name: "debug_print", parameters: [{ name: "object" }], docs: ["Prints OBJECT for debugging."] },
  { name: "apropos", parameters: [{ name: "pattern" }], docs: ["Searches the live image for names matching PATTERN."] },
  { name: "load_file", parameters: [{ name: "path" }], docs: ["Loads and compiles a Magik source file."] },
];

export function coreParentsOf(className: string): string[] {
  const seen = new Set<string>();
  const walk = (name: string): void => {
    const exemplar = CORE_EXEMPLARS.find((item) => item.name.toLowerCase() === name.toLowerCase());
    for (const parent of exemplar?.parents ?? []) {
      if (!seen.has(parent.toLowerCase())) {
        seen.add(parent.toLowerCase());
        walk(parent);
      }
    }
  };
  walk(className);
  return [...seen];
}

export function coreMethodsFor(className: string, includeInherited = true): CoreMethod[] {
  const owners = new Set([className.toLowerCase()]);
  if (includeInherited) {
    for (const parent of coreParentsOf(className)) {
      owners.add(parent);
    }
    owners.add("object");
  }
  return CORE_METHODS.filter((item) => owners.has(item.owner.toLowerCase()));
}

export function findCoreMethod(name: string, owner?: string): CoreMethod | undefined {
  return CORE_METHODS.find(
    (item) => item.name.toLowerCase() === name.toLowerCase() && (!owner || item.owner.toLowerCase() === owner.toLowerCase()),
  );
}

export function findCoreGlobal(name: string): CoreGlobal | undefined {
  return CORE_GLOBALS.find((item) => item.name.toLowerCase() === name.toLowerCase());
}

export function formatCoreSignature(method: CoreMethod): string {
  const params = method.parameters.map((parameter) => parameter.name).join(", ");
  return `${method.owner}.${method.name}(${params})${method.returns ? ` -> ${method.returns}` : ""}`;
}
