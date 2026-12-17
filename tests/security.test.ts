import { describe, expect, it } from "vitest";
import { decodeSession, encodeSession } from "@/lib/session";
import { hit } from "@/lib/rate-limit";
import * as v from "@/lib/validation";
import { buildCsp } from "@/middleware";

describe("session tokens", () => {
  it("round-trips a valid token", () => {
    expect(decodeSession(encodeSession("user123"))).toBe("user123");
  });

  it("rejects a raw user id (the old forgeable cookie)", () => {
    expect(decodeSession("user123")).toBeNull();
  });

  it("rejects a token whose user id was swapped", () => {
    const [, expires, sig] = encodeSession("user123").split(".");
    expect(decodeSession(`admin999.${expires}.${sig}`)).toBeNull();
  });

  it("rejects a token whose expiry was extended", () => {
    const [id, expires, sig] = encodeSession("user123").split(".");
    expect(decodeSession(`${id}.${Number(expires) + 1}.${sig}`)).toBeNull();
  });

  it("rejects an expired token", () => {
    const token = encodeSession("user123", Date.now() - 9 * 3600_000);
    expect(decodeSession(token)).toBeNull();
  });

  it("rejects malformed tokens", () => {
    for (const bad of ["", "a.b", "a.b.c.d", "user.123.%%%"]) expect(decodeSession(bad)).toBeNull();
  });
});

describe("rate limiter", () => {
  it("blocks after the limit and resets after the window", () => {
    const key = `test-${Math.random()}`;
    const t = 1_000_000;
    expect(hit(key, 2, 1000, t)).toBe(true);
    expect(hit(key, 2, 1000, t + 1)).toBe(true);
    expect(hit(key, 2, 1000, t + 2)).toBe(false);
    expect(hit(key, 2, 1000, t + 1001)).toBe(true);
  });
});

describe("input validation", () => {
  const form = (entries: Record<string, string>) => {
    const f = new FormData();
    Object.entries(entries).forEach(([k, val]) => f.set(k, val));
    return f;
  };

  it("enforces length limits and rejects control characters", () => {
    expect(v.text(form({ name: "  GreenLoop  " }), "name")).toBe("GreenLoop");
    expect(v.text(form({ name: "x".repeat(v.LIMITS.name + 1) }), "name")).toBeNull();
    expect(v.text(form({ name: "bad\u0000name" }), "name")).toBeNull();
    expect(v.text(form({ name: "   " }), "name")).toBeNull();
  });

  it("only accepts safe ids", () => {
    expect(v.id(form({ id: "cmabc123" }), "id")).toBe("cmabc123");
    expect(v.id(form({ id: "abc' OR 1=1" }), "id")).toBeNull();
    expect(v.id(form({ id: "x".repeat(65) }), "id")).toBeNull();
  });

  it("parses whole dollars within bounds", () => {
    expect(v.dollars(form({ a: "$1,000" }), "a")).toBe(1000);
    expect(v.dollars(form({ a: "10.5" }), "a")).toBeNull();
    expect(v.dollars(form({ a: "-5" }), "a")).toBeNull();
    expect(v.dollars(form({ a: "0" }), "a")).toBeNull();
    expect(v.dollars(form({ a: "999999999999" }), "a")).toBeNull();
    expect(v.dollars(form({ a: "400" }), "a", 365)).toBeNull();
  });

  it("normalizes and checks emails", () => {
    expect(v.email(form({ email: " Me@Example.COM " }))).toBe("me@example.com");
    expect(v.email(form({ email: "not-an-email" }))).toBeNull();
  });
});

describe("content security policy", () => {
  it("is strict in production", () => {
    const csp = buildCsp("abc", false);
    expect(csp).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic'");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
  });
});
