import { tokenize } from "./lexer";

const BINARY = new Set(["<<", "^<<", ">>", "+", "-", "*", "/", "=", "<", ">", "<=", ">=", "~=", "<>", "_and", "_or", "_xor", "_andif", "_orif", "_is", "_isnt", "_cf"]);

/**
 * Normalize operator spacing and method-call parentheses.
 * Strings, comments, and regex literals are left unchanged.
 */
export function formatOperators(line: string): string {
  const tokens = tokenize(line).filter((token) => token.kind !== "newline" && token.kind !== "eof");
  if (tokens.length === 0) {
    return line.trimEnd();
  }
  let result = "";
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (!token) {
      continue;
    }
    const prev = tokens[i - 1];
    if (token.kind === "comment" || token.kind === "docComment") {
      result = `${result.trimEnd()} ${token.value}`;
      continue;
    }
    if (token.value === "(" && prev && (prev.kind === "identifier" || prev.kind === "keyword")) {
      result = `${result.trimEnd()}(`;
      continue;
    }
    if (BINARY.has(token.value) || token.value === "<<") {
      result = `${result.trimEnd()} ${token.value} `;
      continue;
    }
    if (token.value === "," ) {
      result = `${result.trimEnd()}, `;
      continue;
    }
    if (prev && result.length > 0 && !result.endsWith(" ") && !result.endsWith("(") && token.value !== ")" && token.value !== "]" && token.value !== "}" && token.value !== "." && prev.value !== "." && prev.value !== "(") {
      result += " ";
    }
    result += token.value;
  }
  return result.trimEnd();
}
