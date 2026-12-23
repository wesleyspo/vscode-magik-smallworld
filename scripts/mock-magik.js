#!/usr/bin/env node
/**
 * Tiny Magik-like REPL used to exercise the VS Code session manager
 * without a Smallworld installation.
 */
const readline = require("node:readline");

const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: false });
process.stdout.write("Mock Magik session ready\nMagikSF> ");

rl.on("line", (line) => {
  const text = line.trim();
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
    return;
  }
  if (text.startsWith("sw_module_manager.load_module")) {
    process.stdout.write(`Reloaded module from ${text}\nMagikSF> `);
    return;
  }
  if (text.includes("!traceback!")) {
    process.stdout.write("---- traceback: mock ----\n[1] !traceback!()\n[2] employee.display()\nMagikSF> ");
    return;
  }
  if (text.includes("method_finder")) {
    process.stdout.write("employee.new\nemployee.display\nmanager.add_report\nMagikSF> ");
    return;
  }
  process.stdout.write(`Evaluated: ${text}\nMagikSF> `);
});
