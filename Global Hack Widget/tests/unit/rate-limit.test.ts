import { beforeEach, describe, expect, it } from "vitest";
import { clientKey, rateLimit, resetRateLimits } from "@/lib/security/rate-limit";

describe("rateLimit", () => {
  beforeEach(() => resetRateLimits());

  it("allows 20 requests per window and blocks the 21st", () => {
    const t = 1_000_000;
    for (let i = 0; i < 20; i++) {
      const r = rateLimit("ip-a", 20, 60_000, t + i);
      expect(r.ok).toBe(true);
      expect(r.remaining).toBe(19 - i);
    }
    const blocked = rateLimit("ip-a", 20, 60_000, t + 30_000);
    expect(blocked).toEqual({ ok: false, remaining: 0, retryAfterSec: 30 });
    expect(rateLimit("ip-b", 20, 60_000, t + 30_000).ok).toBe(true);
  });

  it("resets when the window ends", () => {
    const t = 2_000_000;
    for (let i = 0; i < 21; i++) rateLimit("ip-c", 20, 60_000, t);
    expect(rateLimit("ip-c", 20, 60_000, t + 59_999).ok).toBe(false);
    const fresh = rateLimit("ip-c", 20, 60_000, t + 60_000);
    expect(fresh).toEqual({ ok: true, remaining: 19, retryAfterSec: 0 });
  });

  it("stays bounded under many distinct keys", () => {
    const t = 3_000_000;
    for (let i = 0; i < 10_050; i++) rateLimit(`k${i}`, 20, 60_000, t);
    // The newest key is still tracked after pruning.
    expect(rateLimit("k10049", 1, 60_000, t).ok).toBe(false);
  });
});

describe("clientKey", () => {
  it("prefers the first x-forwarded-for hop, then x-real-ip", () => {
    expect(clientKey({ headers: new Headers({ "x-forwarded-for": "203.0.113.5, 10.0.0.1", "x-real-ip": "198.51.100.1" }) })).toBe("203.0.113.5");
    expect(clientKey({ headers: new Headers({ "x-real-ip": "198.51.100.1" }) })).toBe("198.51.100.1");
    expect(clientKey({ headers: new Headers() })).toBe("anonymous");
  });
});
