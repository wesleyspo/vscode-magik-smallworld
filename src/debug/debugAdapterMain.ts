/**
 * Standalone entry kept for packaging completeness. The extension uses an
 * inline debug adapter so the debugger can talk to the live session manager.
 * This process prints a short notice if launched directly.
 */
process.stderr.write("Magik debug adapter runs inline inside the VS Code extension host.\n");
