export interface GisAliasStanza {
  name: string;
  line: number;
  endLine: number;
}

/**
 * Parse Smallworld gis_aliases stanzas. A stanza starts with a bare name and ends at `end`.
 */
export function parseGisAliases(source: string): GisAliasStanza[] {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const stanzas: GisAliasStanza[] = [];
  let current: GisAliasStanza | undefined;

  lines.forEach((raw, index) => {
    const line = raw.replace(/#.*$/, "").trim();
    if (!line) {
      return;
    }
    if (!current && !/\s/.test(line) && line.toLowerCase() !== "end") {
      current = { name: line, line: index + 1, endLine: index + 1 };
      return;
    }
    if (current && line.toLowerCase() === "end") {
      current.endLine = index + 1;
      stanzas.push(current);
      current = undefined;
    }
  });

  if (current) {
    stanzas.push(current);
  }
  return stanzas;
}
