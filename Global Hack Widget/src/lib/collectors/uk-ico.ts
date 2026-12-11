import { parseHtmlList } from "./html-common";
import { CollectorError, httpGet, isAllowedByRobots, maxIso, newerThan, type Collector } from "./types";

/** ICO enforcement list (research_notes §2.1). The enforcement RSS was retired, so polite HTML polling only. */
export const UK_ICO_ENFORCEMENT = "https://ico.org.uk/action-weve-taken/enforcement/";

export const ukIcoCollector: Collector = {
  name: "uk_ico_enforcement",
  label: "UK ICO enforcement",
  sourceKind: "official_regulator",
  cadenceMinutes: 360,
  core: false,
  async run(ctx) {
    if (!(await isAllowedByRobots(UK_ICO_ENFORCEMENT, ctx.fetchImpl))) {
      throw new CollectorError("NOT_CONFIGURED", "robots.txt disallows the ICO enforcement page");
    }
    const res = await httpGet(UK_ICO_ENFORCEMENT, { fetchImpl: ctx.fetchImpl, signal: ctx.signal });
    const items = parseHtmlList(
      res.body,
      {
        name: "uk_ico_enforcement",
        sourceKind: "official_regulator",
        tier: "CONFIRMED_OFFICIAL",
        country: "GB",
        baseUrl: UK_ICO_ENFORCEMENT,
        pathPrefix: "/action-weve-taken/enforcement/",
        fallbackType: "enforcement",
      },
      ctx.now,
    );
    return {
      items: items.filter((i) => newerThan(i.publishedAt, ctx.cursor)),
      cursor: maxIso(items.map((i) => i.publishedAt), ctx.cursor),
      etag: null,
      httpStatus: res.status,
      notModified: false,
    };
  },
};
