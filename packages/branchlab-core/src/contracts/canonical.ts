/**
 * Canonical bytes (04 §1): strict UTF-8 JSON decoding, RFC 8785 JCS serialization
 * and a pure synchronous SHA-256. No host crypto, locale or I/O.
 */

export type Json = null | boolean | number | string | readonly Json[] | { readonly [key: string]: Json };
export type JsonObject = { readonly [key: string]: Json };

export type CanonicalErrorCode =
  | "tooLarge"
  | "bom"
  | "invalidUtf8"
  | "loneSurrogate"
  | "syntax"
  | "duplicateKey"
  | "forbiddenKey"
  | "fraction"
  | "exponent"
  | "negativeZero"
  | "unsafeInteger"
  | "tooDeep"
  | "trailingData"
  | "notJson";

export class CanonicalError extends Error {
  readonly code: CanonicalErrorCode;
  readonly offset: number;
  constructor(code: CanonicalErrorCode, offset: number, message: string) {
    super(`${code} at byte ${String(offset)}: ${message}`);
    this.name = "CanonicalError";
    this.code = code;
    this.offset = offset;
  }
}

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export interface ParseLimits {
  readonly maxBytes: number;
  readonly maxDepth: number;
}

export const DEFAULT_PARSE_LIMITS: ParseLimits = { maxBytes: 256 * 1024, maxDepth: 32 };

/** Strict UTF-8 decode. Rejects BOM, overlong forms, surrogate code points and truncation. */
export function decodeUtf8Strict(bytes: Uint8Array): string {
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    throw new CanonicalError("bom", 0, "byte order mark is not allowed");
  }
  let out = "";
  let i = 0;
  const n = bytes.length;
  const byteAt = (k: number): number => {
    const b = bytes[k];
    if (b === undefined) throw new CanonicalError("invalidUtf8", k, "truncated sequence");
    return b;
  };
  const cont = (k: number): number => {
    const b = byteAt(k);
    if ((b & 0xc0) !== 0x80) throw new CanonicalError("invalidUtf8", k, "expected continuation byte");
    return b & 0x3f;
  };
  const parts: string[] = [];
  while (i < n) {
    const b0 = byteAt(i);
    let cp: number;
    if (b0 < 0x80) {
      cp = b0;
      i += 1;
    } else if (b0 >= 0xc2 && b0 <= 0xdf) {
      cp = ((b0 & 0x1f) << 6) | cont(i + 1);
      i += 2;
    } else if (b0 >= 0xe0 && b0 <= 0xef) {
      cp = ((b0 & 0x0f) << 12) | (cont(i + 1) << 6) | cont(i + 2);
      if (cp < 0x800) throw new CanonicalError("invalidUtf8", i, "overlong encoding");
      if (cp >= 0xd800 && cp <= 0xdfff) throw new CanonicalError("loneSurrogate", i, "encoded surrogate code point");
      i += 3;
    } else if (b0 >= 0xf0 && b0 <= 0xf4) {
      cp = ((b0 & 0x07) << 18) | (cont(i + 1) << 12) | (cont(i + 2) << 6) | cont(i + 3);
      if (cp < 0x10000 || cp > 0x10ffff) throw new CanonicalError("invalidUtf8", i, "code point out of range");
      i += 4;
    } else {
      throw new CanonicalError("invalidUtf8", i, "invalid leading byte");
    }
    out += String.fromCodePoint(cp);
    if (out.length >= 4096) {
      parts.push(out);
      out = "";
    }
  }
  parts.push(out);
  return parts.join("");
}

/** UTF-8 encode a well-formed string. Lone surrogates are rejected. */
export function encodeUtf8(text: string): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < text.length; i += 1) {
    let cp = text.charCodeAt(i);
    if (cp >= 0xd800 && cp <= 0xdbff) {
      const lo = text.charCodeAt(i + 1);
      if (!(lo >= 0xdc00 && lo <= 0xdfff)) throw new CanonicalError("loneSurrogate", i, "unpaired high surrogate");
      cp = 0x10000 + ((cp - 0xd800) << 10) + (lo - 0xdc00);
      i += 1;
    } else if (cp >= 0xdc00 && cp <= 0xdfff) {
      throw new CanonicalError("loneSurrogate", i, "unpaired low surrogate");
    }
    if (cp < 0x80) out.push(cp);
    else if (cp < 0x800) out.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
    else if (cp < 0x10000) out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    else out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
  }
  return Uint8Array.from(out);
}

/** Parse strict canonical-domain JSON from bytes (integers only, no duplicates). */
export function parseCanonicalJson(bytes: Uint8Array, limits: ParseLimits = DEFAULT_PARSE_LIMITS): Json {
  if (bytes.length > limits.maxBytes) {
    throw new CanonicalError("tooLarge", limits.maxBytes, `input exceeds ${String(limits.maxBytes)} bytes`);
  }
  return parseCanonicalText(decodeUtf8Strict(bytes), limits);
}

/** Parse strict JSON text. Offsets are UTF-16 indices into the text. */
export function parseCanonicalText(text: string, limits: ParseLimits = DEFAULT_PARSE_LIMITS): Json {
  let pos = 0;
  const fail = (code: CanonicalErrorCode, message: string): never => {
    throw new CanonicalError(code, pos, message);
  };
  const ws = (): void => {
    for (;;) {
      const c = text.charCodeAt(pos);
      if (c === 0x20 || c === 0x09 || c === 0x0a || c === 0x0d) pos += 1;
      else return;
    }
  };
  const parseString = (): string => {
    pos += 1;
    let out = "";
    for (;;) {
      if (pos >= text.length) fail("syntax", "unterminated string");
      const c = text.charCodeAt(pos);
      if (c === 0x22) {
        pos += 1;
        break;
      }
      if (c < 0x20) fail("syntax", "control character in string");
      if (c === 0x5c) {
        const e = text[pos + 1];
        pos += 2;
        switch (e) {
          case '"': out += '"'; break;
          case "\\": out += "\\"; break;
          case "/": out += "/"; break;
          case "b": out += "\b"; break;
          case "f": out += "\f"; break;
          case "n": out += "\n"; break;
          case "r": out += "\r"; break;
          case "t": out += "\t"; break;
          case "u": {
            const hex = text.slice(pos, pos + 4);
            if (!/^[0-9a-fA-F]{4}$/.test(hex)) fail("syntax", "bad unicode escape");
            out += String.fromCharCode(parseInt(hex, 16));
            pos += 4;
            break;
          }
          default:
            fail("syntax", "bad escape");
        }
        continue;
      }
      out += text[pos] ?? "";
      pos += 1;
    }
    for (let i = 0; i < out.length; i += 1) {
      const u = out.charCodeAt(i);
      if (u >= 0xd800 && u <= 0xdbff) {
        const lo = out.charCodeAt(i + 1);
        if (!(lo >= 0xdc00 && lo <= 0xdfff)) fail("loneSurrogate", "unpaired high surrogate in string");
        i += 1;
      } else if (u >= 0xdc00 && u <= 0xdfff) {
        fail("loneSurrogate", "unpaired low surrogate in string");
      }
    }
    return out;
  };
  const parseNumber = (): number => {
    const start = pos;
    if (text[pos] === "-") pos += 1;
    if (text[pos] === "0") pos += 1;
    else if (/[1-9]/.test(text[pos] ?? "")) while (/[0-9]/.test(text[pos] ?? "")) pos += 1;
    else fail("syntax", "invalid number");
    const next = text[pos];
    if (next === ".") fail("fraction", "fractional numbers are not canonical");
    if (next === "e" || next === "E") fail("exponent", "exponent numbers are not canonical");
    if (/[0-9]/.test(next ?? "")) fail("syntax", "leading zero");
    const token = text.slice(start, pos);
    if (token === "-0") {
      pos = start;
      fail("negativeZero", "-0 is not canonical");
    }
    const value = Number(token);
    if (!Number.isSafeInteger(value)) {
      pos = start;
      fail("unsafeInteger", `integer ${token} exceeds ±(2^53−1)`);
    }
    return value;
  };
  const parseValue = (depth: number): Json => {
    if (depth > limits.maxDepth) fail("tooDeep", `nesting deeper than ${String(limits.maxDepth)}`);
    ws();
    const c = text[pos];
    if (c === "{") {
      pos += 1;
      const obj: Record<string, Json> = {};
      const keys = new Set<string>();
      ws();
      if (text[pos] === "}") {
        pos += 1;
        return obj;
      }
      for (;;) {
        ws();
        if (text[pos] !== '"') fail("syntax", "expected object key");
        const keyStart = pos;
        const key = parseString();
        if (keys.has(key)) {
          pos = keyStart;
          fail("duplicateKey", `duplicate key "${key}"`);
        }
        if (FORBIDDEN_KEYS.has(key)) {
          pos = keyStart;
          fail("forbiddenKey", `prototype-sensitive key "${key}"`);
        }
        keys.add(key);
        ws();
        if (text[pos] !== ":") fail("syntax", "expected ':'");
        pos += 1;
        Object.defineProperty(obj, key, { value: parseValue(depth + 1), enumerable: true, writable: false, configurable: false });
        ws();
        if (text[pos] === ",") {
          pos += 1;
          continue;
        }
        if (text[pos] === "}") {
          pos += 1;
          return obj;
        }
        fail("syntax", "expected ',' or '}'");
      }
    }
    if (c === "[") {
      pos += 1;
      const arr: Json[] = [];
      ws();
      if (text[pos] === "]") {
        pos += 1;
        return arr;
      }
      for (;;) {
        arr.push(parseValue(depth + 1));
        ws();
        if (text[pos] === ",") {
          pos += 1;
          continue;
        }
        if (text[pos] === "]") {
          pos += 1;
          return arr;
        }
        fail("syntax", "expected ',' or ']'");
      }
    }
    if (c === '"') return parseString();
    if (c === "-" || /[0-9]/.test(c ?? "")) return parseNumber();
    if (text.startsWith("true", pos)) {
      pos += 4;
      return true;
    }
    if (text.startsWith("false", pos)) {
      pos += 5;
      return false;
    }
    if (text.startsWith("null", pos)) {
      pos += 4;
      return null;
    }
    return fail("syntax", "unexpected token");
  };
  const value = parseValue(0);
  ws();
  if (pos !== text.length) fail("trailingData", "trailing data after JSON value");
  return value;
}

function jcsString(s: string): string {
  let out = '"';
  for (let i = 0; i < s.length; i += 1) {
    const c = s.charCodeAt(i);
    if (c === 0x22) out += '\\"';
    else if (c === 0x5c) out += "\\\\";
    else if (c === 0x08) out += "\\b";
    else if (c === 0x09) out += "\\t";
    else if (c === 0x0a) out += "\\n";
    else if (c === 0x0c) out += "\\f";
    else if (c === 0x0d) out += "\\r";
    else if (c < 0x20) out += `\\u${c.toString(16).padStart(4, "0")}`;
    else if (c >= 0xd800 && c <= 0xdfff) {
      const lo = s.charCodeAt(i + 1);
      if (c <= 0xdbff && lo >= 0xdc00 && lo <= 0xdfff) {
        out += s[i] ?? "";
        out += s[i + 1] ?? "";
        i += 1;
      } else {
        throw new CanonicalError("loneSurrogate", i, "cannot serialize a lone surrogate");
      }
    } else out += s[i] ?? "";
  }
  return `${out}"`;
}

function compareUtf16(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** RFC 8785 JCS for the canonical domain (safe integers, strings, booleans, null, arrays, objects). */
export function jcs(value: Json): string {
  if (value === null) return "null";
  if (value === true) return "true";
  if (value === false) return "false";
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) throw new CanonicalError("unsafeInteger", 0, `cannot serialize ${String(value)}`);
    if (Object.is(value, -0)) throw new CanonicalError("negativeZero", 0, "cannot serialize -0");
    return String(value);
  }
  if (typeof value === "string") return jcsString(value);
  if (Array.isArray(value)) {
    const items: string[] = [];
    for (const item of value as readonly Json[]) items.push(jcs(item));
    return `[${items.join(",")}]`;
  }
  if (typeof value === "object") {
    const obj = value as JsonObject;
    const keys = Object.keys(obj).sort(compareUtf16);
    const parts: string[] = [];
    for (const key of keys) {
      const v = obj[key];
      if (v === undefined) throw new CanonicalError("notJson", 0, `undefined member "${key}"`);
      parts.push(`${jcsString(key)}:${jcs(v)}`);
    }
    return `{${parts.join(",")}}`;
  }
  throw new CanonicalError("notJson", 0, `non-JSON value of type ${typeof value}`);
}

export function jcsBytes(value: Json): Uint8Array {
  return encodeUtf8(jcs(value));
}

// ---------------------------------------------------------------- SHA-256 (FIPS 180-4)

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01,
  0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc,
  0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08,
  0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

/** Pure SHA-256. Returns the 32 digest bytes. */
export function sha256(data: Uint8Array): Uint8Array {
  const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const bitLen = data.length * 8;
  const padded = new Uint8Array((((data.length + 9 + 63) >> 6) << 6));
  padded.set(data);
  padded[data.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(padded.length - 4, bitLen >>> 0, false);
  const w = new Uint32Array(64);
  for (let off = 0; off < padded.length; off += 64) {
    for (let t = 0; t < 16; t += 1) w[t] = view.getUint32(off + t * 4, false);
    for (let t = 16; t < 64; t += 1) {
      const a = w[t - 15] ?? 0;
      const b = w[t - 2] ?? 0;
      const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
      const s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
      w[t] = ((w[t - 16] ?? 0) + s0 + (w[t - 7] ?? 0) + s1) >>> 0;
    }
    let a = h[0] ?? 0, b = h[1] ?? 0, c = h[2] ?? 0, d = h[3] ?? 0, e = h[4] ?? 0, f = h[5] ?? 0, g = h[6] ?? 0, hh = h[7] ?? 0;
    for (let t = 0; t < 64; t += 1) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + S1 + ch + (K[t] ?? 0) + (w[t] ?? 0)) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = (d + t1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) >>> 0;
    }
    h[0] = ((h[0] ?? 0) + a) >>> 0;
    h[1] = ((h[1] ?? 0) + b) >>> 0;
    h[2] = ((h[2] ?? 0) + c) >>> 0;
    h[3] = ((h[3] ?? 0) + d) >>> 0;
    h[4] = ((h[4] ?? 0) + e) >>> 0;
    h[5] = ((h[5] ?? 0) + f) >>> 0;
    h[6] = ((h[6] ?? 0) + g) >>> 0;
    h[7] = ((h[7] ?? 0) + hh) >>> 0;
  }
  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  for (let i = 0; i < 8; i += 1) outView.setUint32(i * 4, h[i] ?? 0, false);
  return out;
}

export function toHex(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += b.toString(16).padStart(2, "0");
  return s;
}

export function sha256Hex(data: Uint8Array): string {
  return toHex(sha256(data));
}

/** Number of 64-byte SHA-256 blocks for a message, used for fuel metering. */
export function sha256Blocks(byteLength: number): number {
  return (byteLength + 9 + 63) >> 6;
}

/** SHA-256 over the JCS bytes of a value, as 64 lowercase hex digits. */
export function hashJson(value: Json): string {
  return sha256Hex(jcsBytes(value));
}

export function isJsonObject(value: Json | undefined): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isJsonArray(value: Json | undefined): value is readonly Json[] {
  return Array.isArray(value);
}
