import { runRssFeeds } from "./rss-common";
import type { Collector } from "./types";

/** UK NCSC feeds (research_notes §2.1, Open Government Licence). */
export const UK_NCSC_FEEDS = [
  "https://www.ncsc.gov.uk/api/1/services/v1/all-rss-feed.xml",
  "https://www.ncsc.gov.uk/api/1/services/v1/report-rss-feed.xml",
];

export const ukNcscCollector: Collector = {
  name: "uk_ncsc_rss",
  label: "UK NCSC",
  sourceKind: "official_cert",
  cadenceMinutes: 30,
  core: true,
  run: (ctx) =>
    runRssFeeds(UK_NCSC_FEEDS, { name: "uk_ncsc_rss", sourceKind: "official_cert", tier: "CONFIRMED_OFFICIAL", country: "GB", fallbackType: "advisory" }, ctx),
};
