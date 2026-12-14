import { createHash } from "node:crypto";
import { TextDecoder } from "node:util";

const decode = new TextDecoder("utf-8", { fatal: true });
function base64Bytes(value, max = 4096) {
  if (typeof value !== "string" || value.length > max || value.length % 4 !== 0 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) throw Error("invalid base64");
  const bytes = Buffer.from(value, "base64");
  if (bytes.toString("base64") !== value) throw Error("noncanonical base64");
  return bytes;
}
function validateRedirect(value) {
  if (typeof value !== "string" || value.length > 2048 || /[\s\\]/.test(value) || /%(?![a-fA-F0-9]{2})/.test(value)) return false;
  try {
    const u = new URL(value);
    if (u.protocol !== "https:" || u.username || u.password || u.hash || u.href !== value) return false;
    const keys = [...u.searchParams.keys()];
    return new Set(keys).size === keys.length && !keys.some(k => ["code", "state", "error", "error_description", "error_uri"].includes(k));
  } catch { return false; }
}
function redirectWith(value, params) {
  if (!validateRedirect(value)) throw Error("invalid redirect");
  const u = new URL(value);
  for (const [key, val] of Object.entries(params)) {
    if (!["code","state","error"].includes(key) || typeof val !== "string" || val.length > 1024 || /[\u0000-\u001f\u007f]/.test(val)) throw Error("invalid redirect value");
    u.searchParams.append(key, val);
  }
  return u.href;
}
function decodeHeaderName(value) {
  if (typeof value !== "string" || value.length > 4096) throw Error("invalid name");
  if (value.startsWith("=?base64?") && value.endsWith("?=")) return decode.decode(base64Bytes(value.slice(9,-2)));
  if (!/^[\x21-\x7e](?:[\x20-\x7e]*[\x21-\x7e])?$/.test(value)) throw Error("invalid name");
  return value;
}
function decodeBasic(value) {
  const raw = decode.decode(base64Bytes(value));
  const colon = raw.indexOf(":");
  if (colon <= 0) throw Error("invalid credentials");
  const field = s => decodeURIComponent(s.replace(/\+/g, " "));
  return [field(raw.slice(0, colon)),field(raw.slice(colon+1))];
}
function createNodeMcpWire() {
  return Object.freeze({urls:Object.freeze({validateRedirect,redirectWith}),decodeHeaderName,decodeBasic});
}
function digestFileBytes(bytes) {
  if (!(bytes instanceof Uint8Array)) throw Error("invalid file bytes");
  return createHash("sha256").update(bytes).digest("base64url");
}
export { createNodeMcpWire, digestFileBytes };
