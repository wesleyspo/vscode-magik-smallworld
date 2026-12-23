import { describe, expect, it } from "vitest";
import { formatStackTrace, parseTraceback } from "../src/debug/tracebackParser";

describe("Magik traceback parser", () => {
  it("parses numbered Smallworld 4.x frames", () => {
    const output = `
---- traceback: renderer (heavy_thread 3563153) ----
time=14/10/2009 17:01:44
sw!version=4.1.0 (swaf)
!snapshot_traceback?!=True
[1] !traceback!()
[2] a ve_tile(detached) .draw_on(a sw:canvas)
[3] sw:hash_table(1).fast_elements()
MagikSF>
`;
    const parsed = parseTraceback(output);
    expect(parsed.header).toContain("traceback");
    expect(parsed.frames.length).toBeGreaterThanOrEqual(3);
    expect(parsed.frames[0]?.name).toContain("traceback");
    expect(parsed.frames[1]?.methodName).toBe("draw_on");
    expect(formatStackTrace(parsed)).toContain("draw_on");
  });

  it("parses Smallworld 5 frames with file and line", () => {
    const parsed = parseTraceback("employee.display(unset) /src/employee.magik:32\nmanager.add_report(a person) /src/manager.magik:12\n");
    expect(parsed.frames[0]?.filePath).toBe("/src/employee.magik");
    expect(parsed.frames[0]?.line).toBe(32);
    expect(parsed.frames[1]?.methodName).toBe("add_report");
  });
});
