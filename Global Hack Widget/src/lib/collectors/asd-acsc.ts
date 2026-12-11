import { runRssFeeds } from "./rss-common";
import type { Collector } from "./types";

/** ASD/ACSC alerts and advisories (research_notes §2.1). /rss/threats and /rssfeed/2 are stale; not used. */
export const ASD_ACSC_FEEDS = ["https://www.cyber.gov.au/rss/alerts", "https://www.cyber.gov.au/rss/advisories"];

export const asdAcscCollector: Collector = {
  name: "asd_acsc_rss",
  label: "ASD / ACSC",
  sourceKind: "official_cert",
  cadenceMinutes: 30,
  core: true,
  run: (ctx) =>
    runRssFeeds(ASD_ACSC_FEEDS, { name: "asd_acsc_rss", sourceKind: "official_cert", tier: "CONFIRMED_OFFICIAL", country: "AU", fallbackType: "advisory" }, ctx),
};
