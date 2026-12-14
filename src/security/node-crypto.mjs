import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/** Use Node's cryptographic entropy and SHA-256; no custom crypto or raw token persistence. */
export function createNodeSecurityCrypto() {
  return Object.freeze({
    randomToken: () => randomBytes(32).toString("base64url"),
    sha256: (value) => createHash("sha256").update(value, "utf8").digest("base64url"),
    equal: (left, right) => {
      if (typeof left !== "string" || typeof right !== "string") return false;
      const a = Buffer.from(left, "utf8"), b = Buffer.from(right, "utf8");
      return a.length === b.length && timingSafeEqual(a, b);
    },
  });
}
