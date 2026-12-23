import { MAGIK_KEYWORD_SET } from "./keywords";

export type TokenKind =
  | "keyword"
  | "identifier"
  | "symbol"
  | "string"
  | "number"
  | "comment"
  | "docComment"
  | "pragma"
  | "operator"
  | "punctuation"
  | "dollar"
  | "regex"
  | "newline"
  | "eof";

export interface Token {
  kind: TokenKind;
  value: string;
  start: number;
  end: number;
  line: number;
  column: number;
}

const TWO_CHAR_OPS = new Set(["<<", "+<<", "-<<", "*<<", "/<<", "**", "~=", "<=", ">=", "<>", "^<<"]);

function isIdentStart(ch: string): boolean {
  return /[A-Za-z_!]/.test(ch);
}

function isIdentPart(ch: string): boolean {
  return /[A-Za-z0-9_!?]/.test(ch);
}

function isDigit(ch: string): boolean {
  return ch >= "0" && ch <= "9";
}

/**
 * Tokenize Magik source. Comments, strings, symbols, regex literals, and `$`
 * terminators are preserved so later passes can reason about structure.
 */
export function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  let line = 1;
  let column = 1;

  const peek = (offset = 0): string => source[i + offset] ?? "";

  const push = (kind: TokenKind, start: number, startLine: number, startCol: number, value: string): void => {
    tokens.push({ kind, value, start, end: i, line: startLine, column: startCol });
  };

  const advance = (): string => {
    const ch = source[i] ?? "";
    i += 1;
    if (ch === "\n") {
      line += 1;
      column = 1;
    } else {
      column += 1;
    }
    return ch;
  };

  while (i < source.length) {
    const start = i;
    const startLine = line;
    const startCol = column;
    const ch = peek();

    if (ch === " " || ch === "\t" || ch === "\r") {
      advance();
      continue;
    }

    if (ch === "\n") {
      advance();
      push("newline", start, startLine, startCol, "\n");
      continue;
    }

    if (ch === "#") {
      const doc = peek(1) === "#";
      while (i < source.length && peek() !== "\n") {
        advance();
      }
      push(doc ? "docComment" : "comment", start, startLine, startCol, source.slice(start, i));
      continue;
    }

    if (ch === '"' || ch === "'") {
      const quote = ch;
      advance();
      while (i < source.length && peek() !== quote && peek() !== "\n") {
        if (peek() === "\\" && peek(1)) {
          advance();
        }
        advance();
      }
      if (peek() === quote) {
        advance();
      }
      push("string", start, startLine, startCol, source.slice(start, i));
      continue;
    }

    if (ch === ":") {
      advance();
      if (peek() === "|") {
        advance();
        while (i < source.length && peek() !== "|" && peek() !== "\n") {
          advance();
        }
        if (peek() === "|") {
          advance();
        }
      } else {
        while (isIdentPart(peek())) {
          advance();
        }
      }
      push("symbol", start, startLine, startCol, source.slice(start, i));
      continue;
    }

    if (ch === "|") {
      advance();
      while (i < source.length && peek() !== "|" && peek() !== "\n") {
        advance();
      }
      if (peek() === "|") {
        advance();
      }
      push("identifier", start, startLine, startCol, source.slice(start, i));
      continue;
    }

    if (ch === "$") {
      advance();
      push("dollar", start, startLine, startCol, "$");
      continue;
    }

    if (isDigit(ch) || (ch === "." && isDigit(peek(1)))) {
      while (isDigit(peek())) {
        advance();
      }
      if (peek() === "." && isDigit(peek(1))) {
        advance();
        while (isDigit(peek())) {
          advance();
        }
      }
      if (peek() === "e" || peek() === "E" || peek() === "&") {
        advance();
        if (peek() === "+" || peek() === "-") {
          advance();
        }
        while (isDigit(peek())) {
          advance();
        }
      }
      push("number", start, startLine, startCol, source.slice(start, i));
      continue;
    }

    if (isIdentStart(ch)) {
      while (isIdentPart(peek())) {
        advance();
      }
      const value = source.slice(start, i);
      const kind: TokenKind = MAGIK_KEYWORD_SET.has(value) ? "keyword" : value === "_pragma" ? "pragma" : "identifier";
      push(value === "_pragma" ? "keyword" : kind, start, startLine, startCol, value);
      continue;
    }

    if (ch === "/") {
      const prev = tokens.length > 0 ? tokens[tokens.length - 1] : undefined;
      const regexContext =
        !prev ||
        prev.kind === "newline" ||
        prev.kind === "operator" ||
        prev.kind === "punctuation" ||
        prev.kind === "keyword" ||
        prev.value === "(" ||
        prev.value === "," ||
        prev.value === "{" ||
        prev.value === "[";
      if (regexContext && peek(1) !== "/" && peek(1) !== " " && peek(1) !== "\t") {
        advance();
        while (i < source.length && peek() !== "/" && peek() !== "\n") {
          if (peek() === "\\" && peek(1)) {
            advance();
          }
          advance();
        }
        if (peek() === "/") {
          advance();
        }
        push("regex", start, startLine, startCol, source.slice(start, i));
        continue;
      }
    }

    const two = ch + peek(1);
    const three = two + peek(2);
    if (TWO_CHAR_OPS.has(three)) {
      advance();
      advance();
      advance();
      push("operator", start, startLine, startCol, three);
      continue;
    }
    if (TWO_CHAR_OPS.has(two) || two === "+<" || two === "-<" || two === "*<" || two === "/<") {
      advance();
      advance();
      if (peek() === "<" && (ch === "+" || ch === "-" || ch === "*" || ch === "/")) {
        advance();
      }
      push("operator", start, startLine, startCol, source.slice(start, i));
      continue;
    }

    if ("(){}[],.;@".includes(ch)) {
      advance();
      push("punctuation", start, startLine, startCol, ch);
      continue;
    }

    advance();
    push("operator", start, startLine, startCol, ch);
  }

  tokens.push({ kind: "eof", value: "", start: source.length, end: source.length, line, column });
  return tokens;
}

export function tokensWithoutTrivia(tokens: Token[]): Token[] {
  return tokens.filter((token) => token.kind !== "comment" && token.kind !== "docComment" && token.kind !== "newline");
}
