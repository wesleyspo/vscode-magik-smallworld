import { EventEmitter } from "node:events";
import * as vscode from "vscode";
import { readConfig } from "../config";
import { buildSessionCommand, describeLaunchCommand } from "./commandBuilder";
import { MagikPseudoterminal } from "./magikPty";
import type { SessionProfile, SessionRecord, SessionStatus } from "./types";

export interface EvaluateResult {
  output: string;
  timedOut: boolean;
}

interface LiveSession {
  record: SessionRecord;
  pty: MagikPseudoterminal;
  terminal: vscode.Terminal;
  output: string;
}

/**
 * Owns Magik child processes, Pseudoterminals, history, and the active session.
 */
export class SessionManager extends EventEmitter {
  private readonly sessions = new Map<string, LiveSession>();
  private activeId: string | undefined;
  private nextId = 1;

  getActive(): SessionRecord | undefined {
    return this.activeId ? this.sessions.get(this.activeId)?.record : undefined;
  }

  list(): SessionRecord[] {
    return [...this.sessions.values()].map((session) => session.record);
  }

  setActive(id: string): void {
    if (this.sessions.has(id)) {
      this.activeId = id;
      this.emit("didChange");
    }
  }

  async start(profile: SessionProfile): Promise<SessionRecord> {
    const config = readConfig();
    const launch = buildSessionCommand(profile, { defaultSmallworldGis: config.smallworldGis });
    const id = `magik-${this.nextId}`;
    this.nextId += 1;

    const record: SessionRecord = {
      id,
      name: profile.name,
      profile,
      status: "starting",
      startedAt: Date.now(),
      history: [],
    };

    const pty = new MagikPseudoterminal(launch, {
      promptPattern: config.promptPattern,
      onOutput: (chunk) => this.handleOutput(id, chunk),
      onExit: (code) => this.handleExit(id, code),
      onPrompt: (prompt) => this.handlePrompt(id, prompt),
    });

    const terminal = vscode.window.createTerminal({ name: `Magik: ${profile.name}`, pty });
    this.sessions.set(id, { record, pty, terminal, output: "" });
    this.activeId = id;
    terminal.show(true);
    pty.write(`# Launching ${describeLaunchCommand(launch)}\r\n`);
    this.emit("didChange");
    return record;
  }

  stop(id?: string): void {
    const target = id ?? this.activeId;
    if (!target) {
      return;
    }
    const session = this.sessions.get(target);
    session?.pty.kill();
    session?.terminal.dispose();
    this.sessions.delete(target);
    if (this.activeId === target) {
      this.activeId = this.list()[0]?.id;
    }
    this.emit("didChange");
  }

  async restart(id?: string): Promise<SessionRecord | undefined> {
    const target = id ?? this.activeId;
    const session = target ? this.sessions.get(target) : undefined;
    if (!session) {
      return undefined;
    }
    const profile = session.record.profile;
    this.stop(target);
    return this.start(profile);
  }

  focus(id?: string): void {
    const session = this.sessions.get(id ?? this.activeId ?? "");
    session?.terminal.show(true);
  }

  interrupt(id?: string): void {
    this.sessions.get(id ?? this.activeId ?? "")?.pty.interrupt();
  }

  transmit(code: string, id?: string): boolean {
    const session = this.sessions.get(id ?? this.activeId ?? "");
    if (!session) {
      void vscode.window.showWarningMessage("No active Magik session. Start a session first.");
      return false;
    }
    const payload = code.endsWith("\n") ? code : `${code}\n`;
    session.pty.write(payload);
    session.record.history.push(payload.trim());
    const max = readConfig().historySize;
    if (session.record.history.length > max) {
      session.record.history.splice(0, session.record.history.length - max);
    }
    this.setStatus(session.record.id, "busy");
    return true;
  }

  async evaluate(code: string, timeoutMs = 4000, id?: string): Promise<EvaluateResult> {
    const session = this.sessions.get(id ?? this.activeId ?? "");
    if (!session) {
      return { output: "No active Magik session.", timedOut: false };
    }
    const startLength = session.output.length;
    this.transmit(code.endsWith("$") ? code : `${code}$`, session.record.id);
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      if (session.record.status === "idle" && session.output.length > startLength) {
        return { output: session.output.slice(startLength), timedOut: false };
      }
      await delay(50);
    }
    return { output: session.output.slice(startLength), timedOut: true };
  }

  getOutput(id?: string): string {
    return this.sessions.get(id ?? this.activeId ?? "")?.output ?? "";
  }

  private handleOutput(id: string, chunk: string): void {
    const session = this.sessions.get(id);
    if (!session) {
      return;
    }
    session.output += chunk;
    if (session.output.length > 200_000) {
      session.output = session.output.slice(-100_000);
    }
    this.emit("didOutput", id, chunk);
  }

  private handlePrompt(id: string, prompt: string): void {
    const session = this.sessions.get(id);
    if (!session) {
      return;
    }
    session.record.lastPrompt = prompt;
    this.setStatus(id, "idle");
  }

  private handleExit(id: string, code: number | undefined): void {
    const session = this.sessions.get(id);
    if (!session) {
      return;
    }
    session.record.status = code && code !== 0 ? "error" : "stopped";
    this.emit("didChange");
  }

  private setStatus(id: string, status: SessionStatus): void {
    const session = this.sessions.get(id);
    if (!session) {
      return;
    }
    session.record.status = status;
    this.emit("didChange");
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
