export interface MsgMetadata {
  language?: string;
  encoding?: string;
  raw: Record<string, string>;
}

export interface MsgEntry {
  key: string;
  text: string;
  section?: string;
  startLine: number;
  endLine: number;
  startColumn: number;
  endColumn: number;
  filePath?: string;
}

export interface ParsedMsgFile {
  metadata: MsgMetadata;
  entries: MsgEntry[];
  duplicates: MsgEntry[];
  filePath?: string;
}

export interface MsgDiagnostic {
  code: string;
  message: string;
  startLine: number;
  endLine: number;
  startColumn: number;
  endColumn: number;
  severity: "error" | "warning";
}

function parseMetadataLine(line: string): { key: string; value: string } | undefined {
  const match = /^#%\s*([A-Za-z_][\w]*)\s*=\s*(.+?)\s*$/.exec(line);
  if (!match?.[1] || match[2] === undefined) {
    return undefined;
  }
  return { key: match[1], value: match[2].replace(/^["']|["']$/g, "") };
}

function keyFromLine(line: string): { key: string; startColumn: number } | undefined {
  const symbol = /^:([A-Za-z_!][\w!?|]*)\s*$/.exec(line);
  if (symbol?.[1]) {
    return { key: symbol[1], startColumn: 2 };
  }
  const bare = /^([A-Za-z_!][\w!?]*)\s*$/.exec(line);
  if (bare?.[1] && !line.startsWith("$") && !line.startsWith("#")) {
    return { key: bare[1], startColumn: 1 };
  }
  return undefined;
}

/**
 * Parse a Smallworld `.msg` catalog: `#%` metadata, `:message_key` (or bare keys),
 * and indented localized text blocks. `$section` lines start a new section.
 */
export function parseMsgFile(source: string, filePath?: string): ParsedMsgFile {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const metadata: MsgMetadata = { raw: {} };
  const entries: MsgEntry[] = [];
  const seen = new Map<string, MsgEntry>();
  const duplicates: MsgEntry[] = [];
  let section: string | undefined;
  let current: MsgEntry | undefined;

  const flush = (): void => {
    if (!current) {
      return;
    }
    current.text = current.text.replace(/\n$/, "");
    entries.push(current);
    const previous = seen.get(current.key.toLowerCase());
    if (previous) {
      duplicates.push(current);
    } else {
      seen.set(current.key.toLowerCase(), current);
    }
    current = undefined;
  };

  lines.forEach((line, index) => {
    const lineNumber = index + 1;
    const trimmed = line.trim();
    if (!trimmed) {
      if (current) {
        current.endLine = lineNumber;
      }
      return;
    }
    const meta = parseMetadataLine(trimmed);
    if (meta) {
      flush();
      metadata.raw[meta.key] = meta.value;
      if (meta.key === "language") {
        metadata.language = meta.value;
      }
      if (meta.key === "text_encoding" || meta.key === "encoding") {
        metadata.encoding = meta.value;
      }
      return;
    }
    if (trimmed.startsWith("#")) {
      return;
    }
    if (trimmed.startsWith("$") && !trimmed.startsWith("$.")) {
      flush();
      section = trimmed.slice(1).trim() || undefined;
      return;
    }
    const indented = /^\s+/.test(line);
    if (!indented) {
      const parsedKey = keyFromLine(trimmed);
      if (parsedKey) {
        flush();
        current = {
          key: parsedKey.key,
          text: "",
          section,
          startLine: lineNumber,
          endLine: lineNumber,
          startColumn: parsedKey.startColumn,
          endColumn: parsedKey.startColumn + parsedKey.key.length,
          filePath,
        };
        return;
      }
    }
    if (current && (indented || current.text.length > 0)) {
      current.text = current.text ? `${current.text}\n${trimmed}` : trimmed;
      current.endLine = lineNumber;
    }
  });
  flush();

  return { metadata, entries, duplicates, filePath };
}

export function diagnoseMsgFile(source: string, filePath?: string): MsgDiagnostic[] {
  const parsed = parseMsgFile(source, filePath);
  return parsed.duplicates.map((entry) => ({
    code: "duplicate-msg-key",
    message: `Duplicate message key :${entry.key} in this .msg file.`,
    startLine: entry.startLine,
    endLine: entry.startLine,
    startColumn: entry.startColumn,
    endColumn: entry.endColumn,
    severity: "error" as const,
  }));
}

export function lookupMsgEntry(entries: MsgEntry[], key: string): MsgEntry[] {
  const needle = key.replace(/^:/, "").toLowerCase();
  return entries.filter((entry) => entry.key.toLowerCase() === needle);
}
