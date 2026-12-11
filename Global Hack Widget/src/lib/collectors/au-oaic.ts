import { parseHtmlList } from "./html-common";
import { CollectorError, httpGet, isAllowedByRobots, maxIso, newerThan, type Collector } from "./types";

/** OAIC media centre (research_notes §2.1). No verified RSS or JSON, so HTML polling every 6 hours. */
export const AU_OAIC_MEDIA = "https://www.oaic.gov.au/news/media-centre";

export const auOaicCollector: Collector = {
  name: "au_oaic_media",
  label: "OAIC media centre",
  sourceKind: "official_regulator",
  cadenceMinutes: 360,
  core: false,
  async run(ctx) {
    if (!(await isAllowedByRobots(AU_OAIC_MEDIA, ctx.fetchImpl))) {
      throw new CollectorError("NOT_CONFIGURED", "robots.txt disallows the OAIC media centre");
    }
    const res = await httpGet(AU_OAIC_MEDIA, { fetchImpl: ctx.fetchImpl, signal: ctx.signal });
    const items = parseHtmlList(
      res.body,
      {
        name: "au_oaic_media",
        sourceKind: "official_regulator",
        tier: "CONFIRMED_OFFICIAL",
        country: "AU",
        baseUrl: AU_OAIC_MEDIA,
        pathPrefix: "/news/media-centre/",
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
