import * as net from "node:net";
import type { MethodFinderHit, MethodFinderQuery } from "./types";

export interface LiveMethodFinderOptions {
  host: string;
  port: number;
  timeoutMs?: number;
}

/**
 * Optional TCP client for a live method_finder helper.
 *
 * Protocol: send one JSON query line, receive one JSON array line of hits.
 * When the socket is unavailable the client returns an empty list so the
 * workspace index remains the source of truth.
 */
export class LiveMethodFinderClient {
  constructor(private readonly options: LiveMethodFinderOptions) {}

  get enabled(): boolean {
    return this.options.port > 0;
  }

  async query(query: MethodFinderQuery): Promise<MethodFinderHit[]> {
    if (!this.enabled) {
      return [];
    }
    const timeoutMs = this.options.timeoutMs ?? 1500;
    return new Promise((resolve) => {
      const socket = net.createConnection({ host: this.options.host, port: this.options.port });
      const chunks: Buffer[] = [];
      const finish = (hits: MethodFinderHit[]): void => {
        socket.destroy();
        resolve(hits);
      };
      const timer = setTimeout(() => finish([]), timeoutMs);
      socket.on("connect", () => {
        socket.write(`${JSON.stringify({ type: "query", query })}\n`);
      });
      socket.on("data", (data) => {
        chunks.push(data);
        const text = Buffer.concat(chunks).toString("utf8");
        if (text.includes("\n")) {
          clearTimeout(timer);
          try {
            const parsed = JSON.parse(text.trim()) as MethodFinderHit[] | { hits: MethodFinderHit[] };
            const hits = Array.isArray(parsed) ? parsed : parsed.hits;
            finish(
              (hits ?? []).map((hit) => ({
                ...hit,
                source: "live" as const,
              })),
            );
          } catch {
            finish([]);
          }
        }
      });
      socket.on("error", () => {
        clearTimeout(timer);
        finish([]);
      });
    });
  }
}

/**
 * Magik snippet that asks a live session to print matching methods.
 * The session manager can transmit this and scrape `class.method` lines.
 */
export function buildLiveSessionQuery(query: MethodFinderQuery): string {
  const className = query.className ?? "";
  const methodName = query.methodName ?? query.text ?? "";
  return [
    "_block",
    `\t_local cls << "${escapeMagik(className)}"`,
    `\t_local meth << "${escapeMagik(methodName)}"`,
    "\t_for m _over method_finder.methods()",
    "\t_loop",
    "\t\t_local label << m.full_name.string",
    "\t\t_if (cls.length = 0 _orif label.matches?(cls)) _andif (meth.length = 0 _orif label.matches?(meth))",
    "\t\t_then",
    "\t\t\twrite(label)",
    "\t\t_endif",
    "\t_endloop",
    "_endblock",
    "$",
  ].join("\n");
}

export function parseLiveSessionHits(output: string): MethodFinderHit[] {
  const hits: MethodFinderHit[] = [];
  for (const line of output.split(/\r?\n/)) {
    const match = /^\s*([A-Za-z_!][\w!?]*)\.([A-Za-z_!][\w!?]*)\s*$/.exec(line);
    if (!match) {
      continue;
    }
    hits.push({
      className: match[1] ?? "",
      methodName: match[2] ?? "",
      source: "live",
    });
  }
  return hits;
}

function escapeMagik(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}
