import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import * as vscode from "vscode";
import type { LaunchCommand } from "./types";

export interface MagikPtyHandlers {
  promptPattern: string;
  onOutput: (chunk: string) => void;
  onExit: (code: number | undefined) => void;
  onPrompt: (prompt: string) => void;
}

/**
 * VS Code Pseudoterminal that owns a Magik / GIS child process.
 */
export class MagikPseudoterminal implements vscode.Pseudoterminal {
  private readonly writeEmitter = new vscode.EventEmitter<string>();
  private readonly closeEmitter = new vscode.EventEmitter<number | void>();
  readonly onDidWrite = this.writeEmitter.event;
  readonly onDidClose = this.closeEmitter.event;

  private child: ChildProcessWithoutNullStreams | undefined;
  private buffer = "";
  private readonly promptRegex: RegExp;

  constructor(
    private readonly launch: LaunchCommand,
    private readonly handlers: MagikPtyHandlers,
  ) {
    this.promptRegex = new RegExp(handlers.promptPattern, "m");
  }

  open(): void {
    try {
      this.child = spawn(this.launch.command, this.launch.args, {
        cwd: this.launch.cwd,
        env: this.launch.env,
        stdio: "pipe",
        windowsHide: true,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.writeEmitter.fire(`Failed to start Magik session: ${message}\r\n`);
      this.closeEmitter.fire(1);
      return;
    }

    this.child.stdout.on("data", (data: Buffer) => this.handleChunk(data.toString("utf8")));
    this.child.stderr.on("data", (data: Buffer) => this.handleChunk(data.toString("utf8")));
    this.child.on("error", (error) => {
      this.writeEmitter.fire(`Magik process error: ${error.message}\r\n`);
    });
    this.child.on("exit", (code) => {
      this.handlers.onExit(code ?? undefined);
      this.closeEmitter.fire(code ?? 0);
    });
  }

  close(): void {
    this.kill();
  }

  handleInput(data: string): void {
    if (!this.child) {
      return;
    }
    const normalized = data === "\r" ? "\n" : data;
    this.child.stdin.write(normalized);
  }

  write(data: string): void {
    this.handleInput(data);
    this.writeEmitter.fire(data.replace(/\n/g, "\r\n"));
  }

  interrupt(): void {
    if (!this.child) {
      return;
    }
    if (process.platform === "win32") {
      this.child.stdin.write("\x03");
    } else {
      this.child.kill("SIGINT");
    }
  }

  kill(): void {
    this.child?.kill();
    this.child = undefined;
  }

  private handleChunk(chunk: string): void {
    const text = chunk.replace(/\n/g, "\r\n");
    this.writeEmitter.fire(text);
    this.handlers.onOutput(chunk);
    this.buffer += chunk;
    if (this.buffer.length > 4000) {
      this.buffer = this.buffer.slice(-2000);
    }
    const lines = this.buffer.split(/\r?\n/);
    const last = lines[lines.length - 1] ?? "";
    if (this.promptRegex.test(last) || this.promptRegex.test(this.buffer)) {
      this.handlers.onPrompt(last.trim());
    }
  }
}
