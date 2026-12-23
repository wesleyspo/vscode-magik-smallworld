#!/usr/bin/env node
/**
 * Tiny Magik-like REPL used to exercise the VS Code session manager
 * without a Smallworld installation.
 */
const readline = require("node:readline");

const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: false });
process.stdout.write("Mock Magik session ready\nMagikSF> ");

function writeRuntimeMock(buffer) {
  const classMatch = /cls_name\s*<<\s*"([^"]*)"/.exec(buffer);
  const methodMatch = /meth_name\s*<<\s*"([^"]*)"/.exec(buffer);
  const className = classMatch?.[1] || "employee";
  const methodName = methodMatch?.[1] || "display";
  process.stdout.write("MAGIK_RUNTIME_BEGIN\n");
  process.stdout.write(`INHERIT ${className}\n`);
  process.stdout.write("INHERIT person\n");
  process.stdout.write(`METHOD ${className} ${methodName}\n`);
  process.stdout.write("SENDER employee.new\n");
  process.stdout.write("SENDER manager.add_report\n");
  process.stdout.write("MAGIK_RUNTIME_END\n");
}

let pending = "";

rl.on("line", (line) => {
  const text = line.trim();
  pending += `${line}\n`;
  if (!text) {
    process.stdout.write("MagikSF> ");
    return;
  }
  if (text === "quit$" || text === "!quit!$") {
    process.stdout.write("Bye\n");
    process.exit(0);
  }
  if (text.startsWith("load_file(")) {
    process.stdout.write(`Loaded ${text}\nMagikSF> `);
    pending = "";
    return;
  }
  if (text.startsWith("sw_module_manager.load_module")) {
    process.stdout.write(`Reloaded module from ${text}\nMagikSF> `);
    pending = "";
    return;
  }
  if (text.includes("!traceback!")) {
    process.stdout.write("---- traceback: mock ----\n[1] !traceback!()\n[2] employee.display()\nMagikSF> ");
    pending = "";
    return;
  }
  if (pending.includes("MAGIK_RUNTIME_BEGIN") || text.includes("MAGIK_RUNTIME_BEGIN") || pending.includes("method_finder.methods()")) {
    if (text.endsWith("$") || pending.includes("MAGIK_RUNTIME_END")) {
      writeRuntimeMock(pending);
      process.stdout.write("MagikSF> ");
      pending = "";
    }
    return;
  }
  if (text.includes("method_finder")) {
    process.stdout.write("employee.new\nemployee.display\nmanager.add_report\nMagikSF> ");
    pending = "";
    return;
  }
  process.stdout.write(`Evaluated: ${text}\nMagikSF> `);
  pending = "";
});
