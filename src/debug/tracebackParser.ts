export interface MagikStackFrame {
  index: number;
  name: string;
  receiver?: string;
  methodName?: string;
  filePath?: string;
  line?: number;
  raw: string;
}

export interface ParsedTraceback {
  header?: string;
  frames: MagikStackFrame[];
}

const FRAME_LINE =
  /^\s*(?:\[(\d+)\]\s*)?(?:(.+?)\s*\.)?([A-Za-z_!][\w!?]*!?(?:\|[^|]+\|)?[\w!?]*)\s*(?:\((.*)\))?\s*(?:\[(?:file\s+)?([^\]]+?)(?:\:(\d+))?\])?\s*$/;

const SW5_FRAME = /^\s*(?:at\s+)?([A-Za-z_!][\w:!?]*)\.([A-Za-z_!][\w!?]*)\((.*)\)(?:\s+(.+):(\d+))?\s*$/;

/**
 * Parse Magik `!traceback!` output from Smallworld 4.x and 5.x sessions.
 */
export function parseTraceback(output: string): ParsedTraceback {
  const frames: MagikStackFrame[] = [];
  let header: string | undefined;
  const lines = output.replace(/\r\n/g, "\n").split("\n");

  for (const line of lines) {
    if (/----\s*traceback/i.test(line)) {
      header = line.trim();
      continue;
    }
    if (!line.trim() || /^Magik(?:SF)?>/.test(line.trim()) || /^time=/.test(line) || /^sw!version=/.test(line) || /^os_text_encoding=/.test(line) || /^!snapshot_traceback/.test(line)) {
      continue;
    }

    const numbered = /^\s*\[(\d+)\]\s*(.*)$/.exec(line);
    const index = numbered ? Number(numbered[1]) : frames.length + 1;
    const body = numbered?.[2] ?? line.trim();

    const sw5 = SW5_FRAME.exec(body);
    if (sw5) {
      frames.push({
        index,
        name: `${sw5[1]}.${sw5[2]}`,
        receiver: sw5[1],
        methodName: sw5[2],
        filePath: sw5[4],
        line: sw5[5] ? Number(sw5[5]) : undefined,
        raw: line,
      });
      continue;
    }

    const classic = FRAME_LINE.exec(body);
    if (classic) {
      const receiver = classic[2]?.trim();
      const methodName = classic[3];
      frames.push({
        index: classic[1] ? Number(classic[1]) : index,
        name: receiver && methodName ? `${receiver}.${methodName}` : methodName ?? body,
        receiver,
        methodName,
        filePath: classic[5],
        line: classic[6] ? Number(classic[6]) : undefined,
        raw: line,
      });
      continue;
    }

    if (/[\w!?]+\.[\w!?]+/.test(body) || /!traceback!/.test(body) || /:/.test(body)) {
      frames.push({
        index,
        name: body,
        raw: line,
      });
    }
  }

  return { header, frames };
}

export function formatStackTrace(parsed: ParsedTraceback): string {
  return parsed.frames.map((frame) => `#${frame.index} ${frame.name}${frame.filePath ? ` (${frame.filePath}:${frame.line ?? 0})` : ""}`).join("\n");
}
