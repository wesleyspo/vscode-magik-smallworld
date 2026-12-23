import { spawn } from "node:child_process";
import * as path from "node:path";
import { describe, expect, it } from "vitest";
import { buildLiveRuntimeQuery, parseLiveRuntimeOutput } from "../src/indexer/liveRuntimeQuery";

describe("live runtime introspection", () => {
  it("builds a Magik query for method definitions, inheritance, and senders", () => {
    const query = buildLiveRuntimeQuery({ className: "employee", methodName: "display" });
    expect(query).toContain("MAGIK_RUNTIME_BEGIN");
    expect(query).toContain("method_finder.methods()");
    expect(query).toContain('cls_name << "employee"');
    expect(query).toContain('meth_name << "display"');
  });

  it("parses structured runtime output", () => {
    const parsed = parseLiveRuntimeOutput(["MAGIK_RUNTIME_BEGIN", "INHERIT employee", "INHERIT person", "METHOD employee display", "SENDER manager.add_report", "MAGIK_RUNTIME_END"].join("\n"));
    expect(parsed.inheritance).toEqual(["employee", "person"]);
    expect(parsed.methods[0]).toEqual({ className: "employee", methodName: "display", source: "live" });
    expect(parsed.senders[0]?.methodName).toBe("add_report");
  });

  it("receives mock runtime senders from scripts/mock-magik.js", async () => {
    const script = path.join(__dirname, "../scripts/mock-magik.js");
    const child = spawn(process.execPath, [script], { stdio: ["pipe", "pipe", "pipe"] });
    const output = await new Promise<string>((resolve, reject) => {
      let text = "";
      const timer = setTimeout(() => {
        child.kill();
        reject(new Error(`mock Magik timed out: ${text}`));
      }, 4000);
      child.stdout.on("data", (chunk: Buffer) => {
        text += chunk.toString("utf8");
        if (text.includes("MAGIK_RUNTIME_END")) {
          clearTimeout(timer);
          child.kill();
          resolve(text);
        }
      });
      child.on("error", reject);
      child.stdin.write(`${buildLiveRuntimeQuery({ className: "employee", methodName: "display" })}\n`);
    });
    const parsed = parseLiveRuntimeOutput(output);
    expect(parsed.methods.some((item) => item.className === "employee" && item.methodName === "display")).toBe(true);
    expect(parsed.senders.length).toBeGreaterThan(0);
    expect(parsed.inheritance).toContain("person");
  });
});
