import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { asdAcscCollector } from "@/lib/collectors/asd-acsc";
import { cisaKevCollector, CISA_KEV_MIRROR, CISA_KEV_URL } from "@/lib/collectors/cisa-kev";
import { globalHackMapCollector, mapGhmStatus } from "@/lib/collectors/globalhackmap";
import { hibpCollector } from "@/lib/collectors/hibp-breaches";
import { COLLECTORS, runIngestion } from "@/lib/collectors/orchestrator";
import { ransomLookCollector } from "@/lib/collectors/ransomlook";
import { ransomwareLiveCollector, RANSOMWARE_LIVE_BASE } from "@/lib/collectors/ransomware-live";
import { CircuitBreaker, CollectorError, httpGet, type CollectorContext } from "@/lib/collectors/types";
import { ukIcoCollector } from "@/lib/collectors/uk-ico";
import { sanitizeDetailed, sanitizeUrl } from "@/lib/security/pii-sanitizer";

const fixture = (name: string) => readFileSync(resolve(__dirname, "../fixtures/feeds", name), "utf8");
const NOW = new Date("2026-12-10T12:00:00Z");

type Route = string | ((url: string) => Response | Promise<Response>);
function mockFetch(routes: Record<string, Route>, calls: string[] = []): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    for (const [prefix, route] of Object.entries(routes)) {
      if (url.startsWith(prefix)) return typeof route === "string" ? new Response(route, { status: 200 }) : route(url);
    }
    throw new TypeError(`fetch failed for ${url}`);
  }) as typeof fetch;
}

const ctx = (fetchImpl: typeof fetch, env: NodeJS.ProcessEnv = {} as NodeJS.ProcessEnv): CollectorContext => ({ cursor: null, etag: null, now: NOW, env, fetchImpl });

describe("collector registry", () => {
  it("has all ten sources (eleven collectors: news-rss covers two feeds)", () => {
    expect(COLLECTORS.map((c) => c.name).sort()).toEqual(
      ["asd_acsc_rss", "au_oaic_media", "bleepingcomputer_rss", "cisa_kev_json", "globalhackmap_snapshot", "hibp_breaches", "itnews_au_rss", "ransomlook_api", "ransomware_live_pro", "uk_ico_enforcement", "uk_ncsc_rss"].sort(),
    );
  });

  it("never calls the deprecated ransomware.live v2 API", () => {
    expect(RANSOMWARE_LIVE_BASE).toBe("https://api-pro.ransomware.live");
    expect(readFileSync(resolve(__dirname, "../../src/lib/collectors/ransomware-live.ts"), "utf8")).not.toMatch(/api\.ransomware\.live\/v2/);
  });
});

describe("individual collectors", () => {
  it("ASD/ACSC parses RSS, strips PII and tags official AU", async () => {
    const feed = fixture("acsc-alerts.xml");
    const batch = await asdAcscCollector.run(ctx(mockFetch({ "https://www.cyber.gov.au/rss/": feed })));
    expect(batch.items.length).toBe(4); // two feeds, same fixture
    const first = batch.items[0]!;
    expect(first).toMatchObject({ country: "AU", tierHint: "CONFIRMED_OFFICIAL", cves: ["CVE-2099-20001"] });
    expect(first.summary).not.toMatch(/someone@example\.com|9999 9999/);
    expect(batch.cursor).toBe("2026-12-09T01:00:00.000Z");
  });

  it("CISA KEV keeps only the last 30 days on first run and falls back to the mirror on 5xx", async () => {
    const calls: string[] = [];
    const f = mockFetch({ [CISA_KEV_URL]: () => new Response("down", { status: 503 }), [CISA_KEV_MIRROR]: fixture("cisa-kev.json") }, calls);
    const batch = await cisaKevCollector.run(ctx(f));
    expect(calls.some((u) => u === CISA_KEV_MIRROR)).toBe(true);
    expect(batch.items.map((i) => i.externalId)).toEqual(["CVE-2099-30001"]);
    expect(batch.items[0]).toMatchObject({ incidentType: "vulnerability", tierHint: "CONFIRMED_OFFICIAL", victimName: "Fortinet" });
  });

  it("HIBP skips spam lists and keeps unverified breaches as claims", async () => {
    const batch = await hibpCollector.run(ctx(mockFetch({ "https://haveibeenpwned.com/": fixture("hibp-breaches.json") })));
    expect(batch.items.map((i) => i.externalId)).toEqual(["SampleShop", "Unverified"]);
    expect(batch.items[0]).toMatchObject({ tierHint: "CREDIBLE_INTEL", recordsConfirmed: 12000, dataClasses: ["credentials"] });
    expect(batch.items[1]).toMatchObject({ tierHint: "UNVERIFIED_CLAIM", recordsClaimed: 900, recordsConfirmed: null });
  });

  it("RansomLook items are claims with neutral wording and no leak links", async () => {
    const batch = await ransomLookCollector.run(ctx(mockFetch({ "https://www.ransomlook.io/": fixture("ransomlook-posts.json") })));
    const first = batch.items[0]!;
    expect(first).toMatchObject({ tierHint: "UNVERIFIED_CLAIM", claimingActor: "akira", victimDomain: "harbourlinefreight.com.au", url: null });
    expect(JSON.stringify(batch.items)).not.toMatch(/mega\.nz|ceo@/);
  });

  it("Ransomware.live is skipped when the key is unset and sends X-API-KEY when set", async () => {
    expect(ransomwareLiveCollector.skipReason?.({} as NodeJS.ProcessEnv)).toMatch(/RANSOMWARE_LIVE_API_KEY/);
    let header: string | null = null;
    const f = (async (_u: RequestInfo | URL, init?: RequestInit) => {
      header = new Headers(init?.headers).get("x-api-key");
      return new Response("[]", { status: 200 });
    }) as typeof fetch;
    await ransomwareLiveCollector.run(ctx(f, { RANSOMWARE_LIVE_API_KEY: "test-key" } as unknown as NodeJS.ProcessEnv));
    expect(header).toBe("test-key");
  });

  it("ICO parses enforcement links only, and respects robots.txt", async () => {
    const html = fixture("ico-enforcement.html");
    const ok = await ukIcoCollector.run(ctx(mockFetch({ "https://ico.org.uk/robots.txt": "User-agent: *\nAllow: /", "https://ico.org.uk/action-weve-taken/": html })));
    expect(ok.items.map((i) => i.externalId)).toEqual(["/action-weve-taken/enforcement/thameside-lettings-ltd", "/action-weve-taken/enforcement/sample-council-fine"]);
    expect(ok.items[0]).toMatchObject({ country: "GB", publishedAt: expect.stringMatching(/^2026-12-0[23]/), tierHint: "CONFIRMED_OFFICIAL" });
    await expect(
      ukIcoCollector.run(ctx(mockFetch({ "https://ico.org.uk/robots.txt": "User-agent: *\nDisallow: /action-weve-taken/", "https://ico.org.uk/action-weve-taken/": html }))),
    ).rejects.toThrow(/robots/);
  });

  it("Global Hack Map maps statuses and raises SCHEMA_DRIFT on HTML", async () => {
    const batch = await globalHackMapCollector.run(ctx(mockFetch({ "https://globalhackmap.vercel.app/": fixture("globalhackmap-snapshot.json") })));
    expect(batch.items.map((i) => i.tierHint)).toEqual(["UNVERIFIED_CLAIM", "CONFIRMED_OFFICIAL"]);
    expect(batch.items[0]).toMatchObject({ recordsClaimed: 40000, recordsConfirmed: null, country: "GB" });
    expect(mapGhmStatus("Reported")).toBe("CREDIBLE_INTEL");
    expect(mapGhmStatus("Disputed")).toBe("DISPUTED");
    await expect(globalHackMapCollector.run(ctx(mockFetch({ "https://globalhackmap.vercel.app/": "<html>blocked</html>" })))).rejects.toMatchObject({ code: "SCHEMA_DRIFT" });
  });
});

describe("HTTP helper and circuit breaker", () => {
  it("retries at most 3 times and then gives up", async () => {
    const calls: string[] = [];
    const f = mockFetch({ "https://x.test/": () => new Response("busy", { status: 503 }) }, calls);
    await expect(httpGet("https://x.test/a", { fetchImpl: f })).rejects.toBeInstanceOf(CollectorError);
    expect(calls).toHaveLength(3);
  }, 15_000);

  it("does not retry a 404", async () => {
    const calls: string[] = [];
    const f = mockFetch({ "https://x.test/": () => new Response("nope", { status: 404 }) }, calls);
    await expect(httpGet("https://x.test/a", { fetchImpl: f })).rejects.toMatchObject({ httpStatus: 404 });
    expect(calls).toHaveLength(1);
  });

  it("backs off 15m, then 1h, then 4h", () => {
    let s = CircuitBreaker.onSuccess();
    const steps: number[] = [];
    for (let i = 0; i < 4; i += 1) {
      s = CircuitBreaker.onFailure(s, NOW);
      steps.push((new Date(s.nextAttemptAt!).getTime() - NOW.getTime()) / 60_000);
    }
    expect(steps).toEqual([15, 60, 240, 240]);
    expect(CircuitBreaker.canAttempt(s, NOW)).toBe(false);
  });
});

describe("orchestrator isolation", () => {
  it("a failing source does not stop the others, and a dry run writes nothing", async () => {
    const f = mockFetch({
      "https://www.cyber.gov.au/rss/": fixture("acsc-alerts.xml"),
      "https://globalhackmap.vercel.app/": () => new Response("forbidden", { status: 403 }),
    });
    const { results } = await runIngestion({ dryRun: true, now: NOW, fetchImpl: f, env: {} as NodeJS.ProcessEnv, sources: ["asd_acsc_rss", "globalhackmap_snapshot", "ransomware_live_pro"] });
    expect(results.asd_acsc_rss).toMatchObject({ status: "ok", fetched: 4, inserted: 0 });
    expect(results.globalhackmap_snapshot).toMatchObject({ status: "error", httpStatus: 403 });
    expect(results.ransomware_live_pro).toMatchObject({ status: "skipped" });
  });
});

describe("PII sanitizer", () => {
  it("removes emails, phone numbers, onion and leak links, card numbers and HTML", () => {
    const r = sanitizeDetailed("<b>Call</b> +44 20 7946 0958 or mail a.b@corp.co.uk; dump at http://abc123xyz.onion/x and https://gofile.io/d/xyz; card 4111 1111 1111 1111");
    expect(r.text).not.toMatch(/7946|a\.b@|onion|gofile|4111|<b>/);
  });
  it("only allows http(s) links that are not leak hosts", () => {
    expect(sanitizeUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeUrl("https://pastebin.com/abc")).toBeNull();
    expect(sanitizeUrl("https://www.ncsc.gov.uk/news/x")).toBe("https://www.ncsc.gov.uk/news/x");
  });
});
