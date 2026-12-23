import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect, it } from "vitest";
import { diagnoseMsgFile, lookupMsgEntry, parseMsgFile } from "../src/language/msgParser";
import { WorkspaceIndexer } from "../src/indexer/workspaceIndexer";

const msgPath = path.join(__dirname, "fixtures/demo_product/modules/demo_module/source/messages.msg");
const root = path.join(__dirname, "fixtures/demo_product");

describe(".msg intelligence", () => {
  it("parses metadata, keys, and localized text", () => {
    const parsed = parseMsgFile(fs.readFileSync(msgPath, "utf8"), msgPath);
    expect(parsed.metadata.language).toBe("en_gb");
    expect(parsed.metadata.encoding).toBe("iso8859_1");
    expect(lookupMsgEntry(parsed.entries, "employee_hired")[0]?.text).toContain("Employee hired");
    expect(parsed.entries.some((entry) => entry.key === "employee_label")).toBe(true);
  });

  it("reports duplicate message keys", () => {
    const diagnostics = diagnoseMsgFile(fs.readFileSync(msgPath, "utf8"), msgPath);
    expect(diagnostics.some((item) => item.code === "duplicate-msg-key" && item.message.includes("employee_label"))).toBe(true);
  });

  it("indexes .msg files and looks up keys from the workspace indexer", () => {
    const indexer = new WorkspaceIndexer();
    indexer.indexRoots({ roots: [root] });
    const hits = indexer.findMessage("employee_label");
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]?.text).toContain("Employee");
    expect(hits[0]?.language).toBe("en_gb");
  });
});
