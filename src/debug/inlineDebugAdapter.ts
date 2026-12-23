import * as vscode from "vscode";
import { parseTraceback } from "./tracebackParser";
import type { SessionManager } from "../sessions/sessionManager";
import type { SessionProfile } from "../sessions/types";
import { readConfig } from "../config";

interface BreakpointRecord {
  id: number;
  path: string;
  line: number;
  verified: boolean;
}

/**
 * Session-backed Debug Adapter Protocol implementation.
 * Launch starts a configured Magik profile; attach binds to the active session.
 */
export class MagikInlineDebugAdapter implements vscode.DebugAdapter {
  private readonly sendEmitter = new vscode.EventEmitter<vscode.DebugProtocolMessage>();
  readonly onDidSendMessage = this.sendEmitter.event;

  private seq = 1;
  private breakpoints: BreakpointRecord[] = [];
  private nextBreakpointId = 1;
  private stopped = false;

  constructor(private readonly sessions: SessionManager) {}

  handleMessage(message: vscode.DebugProtocolMessage): void {
    void this.dispatch(message as DebugRequest);
  }

  dispose(): void {
    this.sendEmitter.dispose();
  }

  private async dispatch(request: DebugRequest): Promise<void> {
    try {
      switch (request.command) {
        case "initialize":
          this.respond(request, {
            supportsConfigurationDoneRequest: true,
            supportsEvaluateForHovers: true,
            supportsTerminateRequest: true,
          });
          this.event("initialized");
          break;
        case "launch":
          await this.launch(request);
          break;
        case "attach":
          await this.attach(request);
          break;
        case "setBreakpoints":
          this.setBreakpoints(request);
          break;
        case "configurationDone":
          this.respond(request, {});
          if ((request.arguments as { stopOnEntry?: boolean } | undefined)?.stopOnEntry) {
            this.stopped = true;
            this.event("stopped", { reason: "entry", threadId: 1, allThreadsStopped: true });
          }
          break;
        case "threads":
          this.respond(request, { threads: [{ id: 1, name: this.sessions.getActive()?.name ?? "Magik" }] });
          break;
        case "stackTrace":
          await this.stackTrace(request);
          break;
        case "scopes":
          this.respond(request, { scopes: [{ name: "Magik", variablesReference: 1, expensive: false }] });
          break;
        case "variables":
          this.respond(request, { variables: [{ name: "session", value: this.sessions.getActive()?.name ?? "none", variablesReference: 0 }] });
          break;
        case "continue":
          this.stopped = false;
          this.sessions.transmit("$");
          this.respond(request, { allThreadsContinued: true });
          this.event("continued", { threadId: 1, allThreadsContinued: true });
          break;
        case "next":
        case "stepIn":
        case "stepOut":
          this.sessions.transmit("!debugger_step!$");
          this.respond(request, {});
          this.event("stopped", { reason: "step", threadId: 1 });
          break;
        case "pause":
          this.sessions.interrupt();
          this.stopped = true;
          this.respond(request, {});
          this.event("stopped", { reason: "pause", threadId: 1 });
          break;
        case "evaluate":
          await this.evaluate(request);
          break;
        case "disconnect":
        case "terminate":
          this.respond(request, {});
          this.event("terminated");
          break;
        default:
          this.respond(request, {});
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.respond(request, {}, false, message);
    }
  }

  private async launch(request: DebugRequest): Promise<void> {
    const args = (request.arguments ?? {}) as { profile?: string; stopOnEntry?: boolean };
    const config = readConfig();
    const profileName = args.profile || config.defaultSessionProfile;
    const profile = config.sessionProfiles.find((item) => item.name === profileName) ?? config.sessionProfiles[0];
    if (!profile) {
      this.respond(request, {}, false, "No Magik session profile configured. Add magik.sessionProfiles in settings.");
      return;
    }
    await this.sessions.start(profile as SessionProfile);
    this.respond(request, {});
    if (args.stopOnEntry) {
      this.event("stopped", { reason: "entry", threadId: 1 });
    }
  }

  private async attach(request: DebugRequest): Promise<void> {
    const args = (request.arguments ?? {}) as { sessionId?: string };
    if (args.sessionId) {
      this.sessions.setActive(args.sessionId);
    }
    if (!this.sessions.getActive()) {
      this.respond(request, {}, false, "No active Magik session to attach to.");
      return;
    }
    this.respond(request, {});
  }

  private setBreakpoints(request: DebugRequest): void {
    const args = (request.arguments ?? {}) as { source?: { path?: string }; breakpoints?: Array<{ line: number }> };
    const path = args.source?.path ?? "";
    this.breakpoints = this.breakpoints.filter((item) => item.path !== path);
    const verified = (args.breakpoints ?? []).map((breakpoint) => {
      const record: BreakpointRecord = { id: this.nextBreakpointId, path, line: breakpoint.line, verified: true };
      this.nextBreakpointId += 1;
      this.breakpoints.push(record);
      this.sessions.transmit(`write("magik-breakpoint ${path}:${breakpoint.line}")$`);
      return { id: record.id, verified: true, line: breakpoint.line };
    });
    this.respond(request, { breakpoints: verified });
  }

  private async stackTrace(request: DebugRequest): Promise<void> {
    const result = await this.sessions.evaluate("!traceback!");
    const parsed = parseTraceback(result.output);
    const frames = parsed.frames.map((frame) => ({
      id: frame.index,
      name: frame.name,
      line: frame.line ?? 0,
      column: 0,
      source: frame.filePath ? { path: frame.filePath } : undefined,
    }));
    this.respond(request, { stackFrames: frames, totalFrames: frames.length });
  }

  private async evaluate(request: DebugRequest): Promise<void> {
    const args = (request.arguments ?? {}) as { expression?: string };
    const expression = args.expression ?? "";
    const result = await this.sessions.evaluate(expression);
    this.respond(request, { result: result.output.trim() || (result.timedOut ? "(timeout)" : ""), variablesReference: 0 });
  }

  private respond(request: DebugRequest, body: Record<string, unknown>, success = true, message?: string): void {
    this.sendEmitter.fire({
      seq: this.seq,
      type: "response",
      request_seq: request.seq,
      command: request.command,
      success,
      message,
      body,
    } as vscode.DebugProtocolMessage);
    this.seq += 1;
  }

  private event(event: string, body?: Record<string, unknown>): void {
    this.sendEmitter.fire({
      seq: this.seq,
      type: "event",
      event,
      body,
    } as vscode.DebugProtocolMessage);
    this.seq += 1;
  }
}

interface DebugRequest {
  seq: number;
  type: string;
  command: string;
  arguments?: unknown;
}

export class MagikDebugAdapterFactory implements vscode.DebugAdapterDescriptorFactory {
  constructor(private readonly sessions: SessionManager) {}

  createDebugAdapterDescriptor(): vscode.DebugAdapterDescriptor {
    return new vscode.DebugAdapterInlineImplementation(new MagikInlineDebugAdapter(this.sessions));
  }
}

export class MagikDebugConfigurationProvider implements vscode.DebugConfigurationProvider {
  resolveDebugConfiguration(_folder: vscode.WorkspaceFolder | undefined, config: vscode.DebugConfiguration): vscode.DebugConfiguration {
    if (!config.type) {
      config.type = "magik";
    }
    if (!config.request) {
      config.request = "attach";
    }
    if (!config.name) {
      config.name = config.request === "launch" ? "Launch Magik Session" : "Attach to Active Magik Session";
    }
    return config;
  }
}
