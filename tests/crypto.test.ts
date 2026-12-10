import { randomBytes } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { base32Decode, base32Encode, decrypt, encrypt, generateTotpSecret, hashPassword, sha256, totpAt, verifyPassword, verifyTotp } from "@/lib/crypto";

beforeAll(() => { process.env.APP_ENCRYPTION_KEY = randomBytes(32).toString("base64"); });

describe("passwords", () => {
  it("verifies the right password, including Hebrew characters", async () => {
    const h = await hashPassword("סיסמה-ארוכה-2026!");
    expect(await verifyPassword("סיסמה-ארוכה-2026!", h)).toBe(true);
    expect(await verifyPassword("סיסמה-ארוכה-2027!", h)).toBe(false);
    expect(await verifyPassword("x", "garbage")).toBe(false);
  });
  it("uses a fresh salt per hash", async () => {
    expect(await hashPassword("same-password-1")).not.toBe(await hashPassword("same-password-1"));
  });
});

describe("field encryption", () => {
  it("round-trips and detects tampering", () => {
    const c = encrypt("סוד MFA");
    expect(decrypt(c)).toBe("סוד MFA");
    const parts = c.split(".");
    const data = Buffer.from(parts[3], "base64"); data[0] ^= 1; parts[3] = data.toString("base64");
    expect(() => decrypt(parts.join("."))).toThrow();
  });
});

describe("TOTP (RFC 6238)", () => {
  it("matches the RFC test vector", () => {
    const secret = base32Encode(Buffer.from("12345678901234567890"));
    expect(totpAt(secret, Math.floor(59 / 30)).slice(-6)).toBe("287082");
  });
  it("accepts ±1 step and rejects older codes", () => {
    const s = generateTotpSecret();
    const now = Date.UTC(2026, 11, 10, 9, 0, 0);
    const step = Math.floor(now / 30000);
    expect(verifyTotp(s, totpAt(s, step), now)).toBe(true);
    expect(verifyTotp(s, totpAt(s, step - 1), now)).toBe(true);
    expect(verifyTotp(s, totpAt(s, step - 3), now)).toBe(false);
    expect(verifyTotp(s, "abc", now)).toBe(false);
  });
  it("base32 round-trips", () => {
    const b = randomBytes(20);
    expect(base32Decode(base32Encode(b)).equals(b)).toBe(true);
    expect(sha256("a")).toHaveLength(64);
  });
});
