import { runRssFeeds } from "./rss-common";
import { INCIDENT_HEADLINE, type Collector } from "./types";

/** Press feeds: headline, timestamp, snippet and link only; never article bodies (research_notes §2.1). */
export const ITNEWS_AU_FEED = "https://www.itnews.com.au/RSS/rss.ashx";
export const BLEEPINGCOMPUTER_FEED = "https://www.bleepingcomputer.com/feed/";

export const itnewsCollector: Collector = {
  name: "itnews_au_rss",
  label: "iTnews AU",
  sourceKind: "press",
  cadenceMinutes: 15,
  core: true,
  run: (ctx) =>
    runRssFeeds([ITNEWS_AU_FEED], { name: "itnews_au_rss", sourceKind: "press", tier: "CREDIBLE_INTEL", country: null, fallbackType: "other", filter: INCIDENT_HEADLINE }, ctx),
};

export const bleepingCollector: Collector = {
  name: "bleepingcomputer_rss",
  label: "BleepingComputer",
  sourceKind: "press",
  cadenceMinutes: 15,
  core: false,
  run: (ctx) =>
    runRssFeeds([BLEEPINGCOMPUTER_FEED], { name: "bleepingcomputer_rss", sourceKind: "press", tier: "CREDIBLE_INTEL", country: null, fallbackType: "other", filter: INCIDENT_HEADLINE }, ctx),
};
