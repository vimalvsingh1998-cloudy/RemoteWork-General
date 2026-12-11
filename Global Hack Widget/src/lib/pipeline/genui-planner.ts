import {
  GenerativeUIPayloadSchema,
  type GenUIModule,
  type GenerativeUIPayload,
  type Lens,
  type ModuleProps,
  type ModuleType,
  type RegulatoryTimer,
} from "@/lib/schemas/genui";
import {
  LEGAL_DISCLAIMER,
  UNVERIFIED_DISCLAIMER,
  displayTitle,
  type CollectorName,
  type DataClass,
  type EntityFootprint,
  type Incident,
  type IncidentType,
  type JurisdictionTag,
  type SourceKind,
  type SourceObservation,
  type VerificationTier,
} from "@/lib/schemas/incident";
import { computeTimers } from "./regulatory-timers";

/**
 * Deterministic Generative UI planner (plan §2.4). Pure and fast: no I/O, no LLM.
 * Every string follows the defamation-safe copy rules: claims are attributed, and the
 * executive brief is built from verifiedFacts and neutral metadata only.
 */

export interface PlanOptions {
  lens?: Lens;
  now?: Date;
  footprint?: EntityFootprint | null;
  notice?: string | null;
}

export interface QueryPlanOptions {
  lens?: Lens;
  now?: Date;
  title: string;
  notice?: string | null;
}

const SHORT = 400;
const TAB = 3000;
const HOUR = 3_600_000;

/** Cuts a string to `max` characters, ending with an ellipsis when cut. */
function trunc(s: string, max = SHORT): string {
  if (s.length <= max) return s;
  return `${s.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

const fmtNumber = (n: number) => n.toLocaleString("en-AU");
const fmtTime = (iso: string) => `${iso.slice(0, 16).replace("T", " ")} UTC`;

const SOURCE_LABELS: Record<CollectorName, string> = {
  asd_acsc_rss: "ASD's ACSC",
  uk_ncsc_rss: "UK NCSC",
  cisa_kev_json: "CISA KEV catalogue",
  ransomware_live_pro: "ransomware.live",
  ransomlook_api: "RansomLook",
  hibp_breaches: "Have I Been Pwned",
  uk_ico_enforcement: "UK ICO",
  au_oaic_media: "OAIC",
  itnews_au_rss: "iTnews",
  bleepingcomputer_rss: "BleepingComputer",
  globalhackmap_snapshot: "Global Hack Map",
};

const DATA_CLASS_LABELS: Record<DataClass, string> = {
  credentials: "Account credentials",
  pii_gov_id: "Government ID numbers",
  financial_payment: "Financial and payment details",
  health_medical: "Health and medical information",
  source_code_keys: "Source code, keys and secrets",
};

const TYPE_LABELS: Record<IncidentType, string> = {
  ransomware: "ransomware incident",
  data_breach: "data security incident",
  vulnerability: "software vulnerability",
  advisory: "security advisory",
  enforcement: "regulatory enforcement action",
  outage: "service outage",
  other: "cyber security incident",
};

const TIER_LABELS: Record<VerificationTier, string> = {
  CONFIRMED_OFFICIAL: "Confirmed by an official source",
  CREDIBLE_INTEL: "Reported by credible sources",
  UNVERIFIED_CLAIM: "Unverified claim",
  DISPUTED: "Disputed",
};

const OFFICIAL_KINDS: SourceKind[] = ["official_regulator", "official_cert", "vuln_catalog"];
const PRESS_KINDS: SourceKind[] = ["press", "breach_catalog"];
const LOCAL_PICKUP_SOURCES: CollectorName[] = ["asd_acsc_rss", "uk_ncsc_rss", "uk_ico_enforcement", "au_oaic_media", "itnews_au_rss"];
const REGULATOR_RE = /\b(OAIC|ACSC|ASD|ICO|NCSC|FCA|APRA|ASIC|NHS)\b/;

const LENS_ORDER: Record<Lens, ModuleType[]> = {
  default: ["verification_meter", "regulatory_countdown", "blast_radius_tree", "data_exposure_card", "jurisdiction_nexus", "signal_velocity_timeline", "executive_brief_composer"],
  ciso: ["verification_meter", "blast_radius_tree", "data_exposure_card", "signal_velocity_timeline", "regulatory_countdown", "jurisdiction_nexus", "executive_brief_composer"],
  dpo: ["verification_meter", "regulatory_countdown", "data_exposure_card", "signal_velocity_timeline", "jurisdiction_nexus", "blast_radius_tree", "executive_brief_composer"],
  supply_chain: ["verification_meter", "blast_radius_tree", "jurisdiction_nexus", "signal_velocity_timeline", "data_exposure_card", "regulatory_countdown", "executive_brief_composer"],
};

const isAU = (t: JurisdictionTag[]) => t.includes("AU_DOMESTIC") || t.includes("US_GLOBAL_AU_IMPACT");
const isUK = (t: JurisdictionTag[]) => t.includes("UK_DOMESTIC") || t.includes("US_GLOBAL_UK_IMPACT");
const isCrossBorder = (t: JurisdictionTag[]) => t.includes("US_GLOBAL_AU_IMPACT") || t.includes("US_GLOBAL_UK_IMPACT");

function unionDataClasses(incident: Incident): DataClass[] {
  return [...new Set([...incident.verifiedFacts.dataClasses, ...incident.claimedFacts.dataClassesClaimed])];
}

function hasVerifiedFacts(incident: Incident): boolean {
  const v = incident.verifiedFacts;
  return v.recordsAffected !== null || v.dataClasses.length > 0 || v.statement !== null || v.disclosedAt !== null || v.sourceUrls.length > 0;
}

function claimant(incident: Incident): string {
  return incident.claimedFacts.claimingActor?.trim() || "An unnamed threat actor";
}

// ---------------------------------------------------------------- modules

function verificationMeter(incident: Incident): ModuleProps<"verification_meter"> {
  const corroboration = { official: 0, press: 0, leakSites: 0, other: 0 };
  for (const o of incident.observations) {
    if (OFFICIAL_KINDS.includes(o.sourceKind)) corroboration.official++;
    else if (PRESS_KINDS.includes(o.sourceKind)) corroboration.press++;
    else if (o.sourceKind === "leak_site_aggregator") corroboration.leakSites++;
    else corroboration.other++;
  }
  const contradictions: string[] = [];
  const claimed = incident.claimedFacts.recordsClaimed;
  const confirmed = incident.verifiedFacts.recordsAffected;
  if (claimed !== null && confirmed !== null && claimed !== confirmed) {
    contradictions.push(`Threat actor claims ${fmtNumber(claimed)} records; confirmed figure is ${fmtNumber(confirmed)}.`);
  }
  if (incident.verificationTier === "DISPUTED") {
    contradictions.push("The organisation or a regulator has disputed this report.");
  }
  return {
    tier: incident.verificationTier,
    title: trunc(displayTitle(incident)),
    corroboration,
    contradictions,
    disclaimer: incident.verificationTier === "UNVERIFIED_CLAIM" ? UNVERIFIED_DISCLAIMER : null,
  };
}

function regulatoryTimers(incident: Incident, now: Date): RegulatoryTimer[] {
  return computeTimers(
    {
      jurisdictionTags: incident.jurisdictionTags,
      incidentType: incident.incidentType,
      dataClasses: unionDataClasses(incident),
      awareAt: incident.awareAt,
      firstSeenAt: incident.firstSeenAt,
    },
    now,
  ).slice(0, 3);
}

function wantsBlastRadius(incident: Incident): boolean {
  return isCrossBorder(incident.jurisdictionTags) || (incident.incidentType === "vulnerability" && incident.cves.length > 0);
}

function blastRadius(incident: Incident, footprint: EntityFootprint | null): ModuleProps<"blast_radius_tree"> {
  const tags = incident.jurisdictionTags;
  const vendor = trunc(incident.victimName?.trim() || footprint?.name || "", 120);
  const vendorLabel = vendor || "Affected vendor";
  const vendorRef = vendor || "the affected vendor";
  const nodes: ModuleProps<"blast_radius_tree">["nodes"] = [{ id: "vendor", label: vendorLabel, kind: "vendor", parentId: null }];

  const cves = incident.cves.slice(0, 10);
  for (const cve of cves) nodes.push({ id: `cve-${cve}`, label: cve, kind: "cve", parentId: "vendor" });

  nodes.push({ id: "products", label: trunc(`${vendor || "Vendor"} products and integrations in use`), kind: "product", parentId: "vendor" });
  let sectorParent = "products";
  if (footprint?.nexus.cloudRegion) {
    const region = footprint.operatesInAU && !footprint.operatesInUK ? "AU" : footprint.operatesInUK && !footprint.operatesInAU ? "UK" : "AU/UK";
    nodes.push({ id: "region", label: `${region} cloud region`, kind: "product", parentId: "products" });
    sectorParent = "region";
  }

  const sector = trunc(incident.sector?.trim() || footprint?.sectors[0]?.trim() || "", 80);
  const sectorNoun = sector ? `${sector} organisations` : "organisations using affected products";
  const sectorIds: string[] = [];
  const au = isAU(tags);
  const uk = isUK(tags);
  if (au || !uk) {
    nodes.push({ id: "sector-au", label: trunc(`AU ${sectorNoun}`), kind: "sector", parentId: sectorParent });
    sectorIds.push("sector-au");
  }
  if (uk || !au) {
    nodes.push({ id: "sector-uk", label: trunc(`UK ${sectorNoun}`), kind: "sector", parentId: sectorParent });
    sectorIds.push("sector-uk");
  }

  const actions: ModuleProps<"blast_radius_tree">["actions"] = [];
  actions.push({ id: "act-inventory", text: trunc(`Check whether you use ${vendorRef} and which products`), appliesTo: ["vendor", "products", ...sectorIds] });
  for (const cve of cves.slice(0, 5)) {
    actions.push({ id: `act-patch-${cve}`, text: trunc(`Apply the vendor fix for ${cve} or the CISA/ACSC mitigation`), appliesTo: [`cve-${cve}`] });
  }
  const dataClasses = unionDataClasses(incident);
  if (isCrossBorder(tags) || dataClasses.includes("credentials") || dataClasses.includes("source_code_keys")) {
    actions.push({ id: "act-rotate", text: trunc(`Rotate credentials and API tokens issued to ${vendorRef} integrations`), appliesTo: ["products", ...sectorIds] });
  }
  actions.push({ id: "act-logs", text: "Review vendor access logs for the last 30 days", appliesTo: ["products", ...(nodes.some((n) => n.id === "region") ? ["region"] : [])] });
  if (isCrossBorder(tags)) {
    actions.push({ id: "act-statement", text: trunc(`Ask ${vendorRef} for an incident statement covering AU/UK data`), appliesTo: ["vendor", ...sectorIds] });
  }

  for (const a of actions) {
    nodes.push({ id: trunc(`node-${a.id}`, 80), label: a.text, kind: "action", parentId: a.appliesTo[0] ?? "vendor" });
  }
  return { nodes: nodes.slice(0, 40), actions: actions.slice(0, 20) };
}

function exposureSteps(dc: DataClass, au: boolean, uk: boolean): string[] {
  const steps: string[] = [];
  switch (dc) {
    case "credentials":
      steps.push("Force password resets for affected accounts", "Turn on multi-factor authentication where it is not already required", "Watch sign-in logs for credential stuffing and password spraying");
      if (uk) steps.push("UK: follow NCSC guidance on passwords and report resulting fraud to Action Fraud");
      if (au) steps.push("AU: follow ACSC guidance on passphrases and multi-factor authentication");
      break;
    case "pii_gov_id":
      steps.push("Tell affected people which identity documents may be involved");
      if (au) steps.push("AU: point people to IDCARE for support", "AU: replace Medicare or driver licence numbers through the issuing agency");
      if (uk) steps.push("UK: watch for identity fraud and consider Cifas protective registration");
      steps.push("Watch for phishing that uses the identity details");
      break;
    case "financial_payment":
      steps.push("Contact the card issuer or bank about affected cards and accounts", "Monitor statements for unfamiliar transactions");
      if (au) steps.push("AU: consider a credit ban through the credit reporting bodies");
      if (uk) steps.push("UK: report resulting fraud to Action Fraud");
      break;
    case "health_medical":
      steps.push("Notify affected patients through the healthcare provider", "Watch for targeted scams that reference medical details");
      if (au) steps.push("AU: check whether the My Health Records Act notification rules apply");
      if (uk) steps.push("UK: check whether NHS data security reporting applies");
      break;
    case "source_code_keys":
      steps.push("Rotate signing keys, API keys and other secrets", "Revoke and reissue access tokens", "Audit CI/CD secrets and repository access");
      break;
  }
  return steps.slice(0, 5).map((s) => trunc(s));
}

function dataExposure(incident: Incident, dataClasses: DataClass[]): ModuleProps<"data_exposure_card"> {
  const tags = incident.jurisdictionTags;
  let au = isAU(tags);
  let uk = isUK(tags);
  if (!au && !uk) au = uk = true;
  return {
    basis: incident.verifiedFacts.dataClasses.length > 0 ? "verified" : "claimed",
    items: dataClasses.slice(0, 5).map((dc) => ({ dataClass: dc, label: DATA_CLASS_LABELS[dc], steps: exposureSteps(dc, au, uk) })),
  };
}

function jurisdictionNexus(incident: Incident, footprint: EntityFootprint | null, timers: RegulatoryTimer[]): ModuleProps<"jurisdiction_nexus"> {
  const n = footprint?.nexus;
  const custMarkets = [n?.auCustomers ? "AU" : null, n?.ukCustomers ? "UK" : null].filter(Boolean).join(" and ");
  const regReason = incident.relevanceReasons.find((r) => REGULATOR_RE.test(r));
  const pickup = incident.observations.filter((o) => LOCAL_PICKUP_SOURCES.includes(o.sourceName));
  const pickupNames = [...new Set(pickup.map((o) => SOURCE_LABELS[o.sourceName]))].join(", ");
  const fromRegistry = footprint ? `Entity registry (${footprint.origin === "seed" ? "curated" : "model-assisted"})` : null;

  const signals: ModuleProps<"jurisdiction_nexus">["signals"] = [
    { key: "customer_base", label: "AU/UK customer base", present: Boolean(n?.auCustomers || n?.ukCustomers), evidence: custMarkets ? `${fromRegistry}: serves ${custMarkets} customers` : null },
    { key: "local_entity", label: "Local subsidiary or registration", present: Boolean(n?.localEntity), evidence: n?.localEntity ? `${fromRegistry}: local entity recorded` : null },
    { key: "cloud_residency", label: "AU/UK cloud data residency", present: Boolean(n?.cloudRegion), evidence: n?.cloudRegion ? `${fromRegistry}: AU or UK cloud region recorded` : null },
    {
      key: "regulatory_nexus",
      label: "Regulatory nexus",
      present: Boolean(regReason) || timers.length > 0,
      evidence: regReason ? trunc(regReason) : timers.length > 0 ? trunc(`Notification clock may apply: ${timers.map((t) => t.authority).join(", ")}`) : null,
    },
    { key: "listed_exposure", label: "ASX/FTSE-listed exposure", present: Boolean(n?.listedExposure), evidence: n?.listedExposure ? `${fromRegistry}: listed-market exposure recorded` : null },
    { key: "local_pickup", label: "Local press or CERT pickup", present: pickup.length > 0, evidence: pickup.length > 0 ? trunc(`Reported by ${pickupNames}`) : null },
  ];
  return {
    tags: incident.jurisdictionTags,
    signals: signals.map((s) => ({ ...s, evidence: s.evidence === null ? null : trunc(s.evidence) })),
    trace: { deterministic: incident.relevanceReasons.slice(0, 12).map((r) => trunc(r)), llm: null },
  };
}

type Stage = ModuleProps<"signal_velocity_timeline">["events"][number]["stage"];

function stageOf(o: SourceObservation): Stage {
  if (o.sourceKind === "leak_site_aggregator") return "claim";
  if (OFFICIAL_KINDS.includes(o.sourceKind)) return "official";
  return "press";
}

function signalVelocity(incident: Incident): ModuleProps<"signal_velocity_timeline"> {
  const sorted = [...incident.observations].sort((a, b) => a.publishedAt.localeCompare(b.publishedAt));
  const events = sorted.slice(0, 30).map((o) => {
    const stage = stageOf(o);
    const title = o.title.trim() || "Untitled report";
    return {
      at: new Date(o.publishedAt).toISOString(),
      stage,
      sourceLabel: SOURCE_LABELS[o.sourceName],
      label: trunc(stage === "claim" ? `Leak-site listing: ${title}` : title),
    };
  });

  const firstClaim = sorted.find((o) => stageOf(o) === "claim");
  const firstCredible = sorted.find((o) => {
    const s = stageOf(o);
    return s === "official" || (s === "press" && (o.tier === "CONFIRMED_OFFICIAL" || o.tier === "CREDIBLE_INTEL"));
  });
  let timeToConfirmationHours: number | null = null;
  if (firstClaim && firstCredible) {
    const diff = Date.parse(firstCredible.publishedAt) - Date.parse(firstClaim.publishedAt);
    if (diff > 0) timeToConfirmationHours = Math.round((diff / HOUR) * 10) / 10;
  }

  const deltas: string[] = [];
  const claimed = incident.claimedFacts.recordsClaimed;
  const confirmed = incident.verifiedFacts.recordsAffected;
  if (claimed !== null && confirmed !== null) {
    const diff = claimed - confirmed;
    deltas.push(
      trunc(
        diff === 0
          ? `${claimant(incident)} claims ${fmtNumber(claimed)} records, matching the confirmed figure.`
          : `${claimant(incident)} claims ${fmtNumber(claimed)} records; confirmed figure is ${fmtNumber(confirmed)} (difference of ${fmtNumber(Math.abs(diff))}).`,
      ),
    );
  } else if (claimed !== null) {
    deltas.push(trunc(`${claimant(incident)} claims ${fmtNumber(claimed)} records; no figure has been confirmed.`));
  }
  return { events, timeToConfirmationHours, deltas };
}

function executiveBrief(incident: Incident, timers: RegulatoryTimer[]): ModuleProps<"executive_brief_composer"> {
  const v = incident.verifiedFacts;
  const verified = hasVerifiedFacts(incident);
  const advisoryLike = incident.incidentType === "vulnerability" || incident.incidentType === "advisory";
  const canName = verified || (advisoryLike && incident.verificationTier !== "UNVERIFIED_CLAIM" && incident.verificationTier !== "DISPUTED");
  const org = canName && incident.victimName?.trim() ? trunc(incident.victimName.trim(), 120) : null;
  const typeLabel = TYPE_LABELS[incident.incidentType];
  const confirmedClasses = v.dataClasses.map((d) => DATA_CLASS_LABELS[d].toLowerCase());
  const cves = incident.cves.slice(0, 10);

  // CISO
  const ciso: string[] = [`Status: ${TIER_LABELS[incident.verificationTier]}.`];
  if (verified) {
    ciso.push(`What is confirmed: ${org ? `${org} has disclosed a ${typeLabel}` : `a ${typeLabel} has been disclosed`}.`);
    if (v.recordsAffected !== null) ciso.push(`Confirmed records affected: ${fmtNumber(v.recordsAffected)}.`);
    if (confirmedClasses.length) ciso.push(`Confirmed data types: ${confirmedClasses.join(", ")}.`);
    if (v.disclosedAt) ciso.push(`Disclosed: ${fmtTime(new Date(v.disclosedAt).toISOString())}.`);
    if (v.statement) ciso.push(`Official statement: ${trunc(v.statement, 800)}`);
  } else if (org) {
    ciso.push(`${org} is named in a published ${typeLabel}. No incident details have been confirmed by the organisation or a regulator.`);
  } else {
    ciso.push("Nothing has been confirmed yet by the organisation concerned or a regulator. Treat this entry as unconfirmed and do not describe the organisation as breached.");
  }
  if (cves.length) ciso.push(`CVEs referenced: ${cves.join(", ")}.`);
  ciso.push("Recommended triage:");
  if (cves.length) ciso.push("- Identify assets running affected products and apply the vendor fix or published CISA/ACSC/NCSC mitigation.");
  ciso.push(`- Check whether you use ${org ?? "the affected supplier"} and which products or integrations connect to it.`);
  if (v.dataClasses.includes("credentials") || v.dataClasses.includes("source_code_keys")) {
    ciso.push("- Rotate credentials, API tokens and secrets shared with the affected service.");
  }
  ciso.push("- Review access logs for related integrations for the last 30 days.");
  if (!verified) ciso.push("- Wait for an official statement before escalating externally.");

  // DPO
  const dpo: string[] = [];
  dpo.push(confirmedClasses.length ? `Personal or sensitive data confirmed: ${confirmedClasses.join(", ")}.` : "Personal data confirmed: none confirmed yet.");
  if (v.recordsAffected !== null) dpo.push(`Confirmed records affected: ${fmtNumber(v.recordsAffected)}.`);
  if (timers.length) {
    dpo.push("Notification clocks that may apply:");
    for (const t of timers) dpo.push(`- ${t.label} (${t.authority}): deadline ${fmtTime(t.deadlineAt)}; ${t.elapsedNote}. Basis: ${t.basis}.`);
  } else {
    dpo.push("No AU/UK notification clock is triggered by the current information.");
  }
  if (!verified) dpo.push("Nothing has been confirmed yet; reassess once the organisation or a regulator issues a statement.");
  dpo.push(LEGAL_DISCLAIMER);

  // Stakeholder
  let stakeholder: string;
  if (verified) {
    const dataLine = confirmedClasses.length ? ` It has confirmed that ${confirmedClasses.join(", ")} were involved.` : "";
    stakeholder = `We are aware that ${org ?? "a supplier"} has disclosed a ${typeLabel}.${dataLine} We are reviewing whether we or our customers are affected and will share an update when we know more.`;
  } else {
    stakeholder = "We are aware of unconfirmed reports about a cyber security incident. Nothing has been confirmed by the organisation concerned or a regulator. We are reviewing whether this affects us and will share an update if that changes.";
  }

  // Quarantine: attributed claims, never part of the tab text.
  const c = incident.claimedFacts;
  const actor = claimant(incident);
  const quarantined: string[] = [];
  if (c.recordsClaimed !== null) quarantined.push(`${actor} claims to hold ${fmtNumber(c.recordsClaimed)} records`);
  if (c.dataClassesClaimed.length) quarantined.push(`${actor} claims the data includes ${c.dataClassesClaimed.map((d) => DATA_CLASS_LABELS[d].toLowerCase()).join(", ")}`);
  if (c.extortionDeadline) quarantined.push(`${actor} has posted an extortion deadline of ${fmtTime(new Date(c.extortionDeadline).toISOString())}`);
  if (c.claimingActor && !quarantined.length) quarantined.push(`${actor} claims responsibility`);
  if (quarantined.length && c.claimSource) quarantined.push(`Claim source: ${c.claimSource}`);
  if (quarantined.length && c.claimedAt) quarantined.push(`Claim first posted ${fmtTime(new Date(c.claimedAt).toISOString())}`);

  return {
    isUnverified: incident.verificationTier === "UNVERIFIED_CLAIM",
    tabs: { ciso: trunc(ciso.join("\n"), TAB), dpo: trunc(dpo.join("\n"), TAB), stakeholder: trunc(stakeholder, TAB) },
    quarantinedClaims: quarantined.slice(0, 10).map((q) => trunc(q)),
  };
}

// ---------------------------------------------------------------- planners

function orderModules(modules: GenUIModule[], lens: Lens): GenUIModule[] {
  const order = LENS_ORDER[lens];
  return [...modules]
    .sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type))
    .map((m, i) => ({ ...m, priority: i }));
}

export function planGenUI(incident: Incident, opts: PlanOptions = {}): GenerativeUIPayload {
  const lens = opts.lens ?? "default";
  const now = opts.now ?? new Date();
  const footprint = opts.footprint ?? null;
  const tags = incident.jurisdictionTags;
  const timers = regulatoryTimers(incident, now);
  const dataClasses = unionDataClasses(incident);

  const modules: GenUIModule[] = [{ type: "verification_meter", priority: 0, props: verificationMeter(incident) }];
  if (timers.length) modules.push({ type: "regulatory_countdown", priority: 0, props: { timers, disclaimer: LEGAL_DISCLAIMER } });
  if (wantsBlastRadius(incident)) modules.push({ type: "blast_radius_tree", priority: 0, props: blastRadius(incident, footprint) });
  if (dataClasses.length) modules.push({ type: "data_exposure_card", priority: 0, props: dataExposure(incident, dataClasses) });
  if (isCrossBorder(tags)) modules.push({ type: "jurisdiction_nexus", priority: 0, props: jurisdictionNexus(incident, footprint, timers) });
  if (incident.observations.length >= 2) modules.push({ type: "signal_velocity_timeline", priority: 0, props: signalVelocity(incident) });
  modules.push({ type: "executive_brief_composer", priority: 0, props: executiveBrief(incident, timers) });

  return GenerativeUIPayloadSchema.parse({
    incidentId: incident.id,
    lens,
    generatedBy: "rules",
    generatedAt: now.toISOString(),
    title: trunc(displayTitle(incident)),
    notice: opts.notice ? trunc(opts.notice) : null,
    modules: orderModules(modules, lens),
  });
}

/**
 * Reorders the modules already in the payload by an LLM-suggested order. Never adds or removes
 * a module; the verification meter stays first and the executive brief stays last.
 */
export function applyLayoutOrder(payload: GenerativeUIPayload, order: ModuleType[]): GenerativeUIPayload {
  const pinnedFirst: ModuleType = "verification_meter";
  const pinnedLast: ModuleType = "executive_brief_composer";
  const middle = payload.modules.filter((m) => m.type !== pinnedFirst && m.type !== pinnedLast);
  const wanted = [...new Set(order)].filter((t) => t !== pinnedFirst && t !== pinnedLast);
  const listed: GenUIModule[] = [];
  for (const t of wanted) {
    const m = middle.find((x) => x.type === t);
    if (m && !listed.includes(m)) listed.push(m);
  }
  const rest = middle.filter((m) => !listed.includes(m));
  const first = payload.modules.filter((m) => m.type === pinnedFirst);
  const last = payload.modules.filter((m) => m.type === pinnedLast);
  const modules = [...first, ...listed, ...rest, ...last].map((m, i) => ({ ...m, priority: i }));
  return GenerativeUIPayloadSchema.parse({ ...payload, generatedBy: "llm", modules });
}

/** Plans the UI for a multi-incident query. Incidents arrive sorted by relevance, highest first. */
export function planForQuery(incidents: Incident[], opts: QueryPlanOptions): GenerativeUIPayload {
  const lens = opts.lens ?? "default";
  const now = opts.now ?? new Date();
  const extra = opts.notice?.trim() ? `${opts.notice.trim()} ` : "";
  const [top] = incidents;
  if (!top) {
    return GenerativeUIPayloadSchema.parse({
      incidentId: null,
      lens,
      generatedBy: "rules",
      generatedAt: now.toISOString(),
      title: trunc(opts.title || "Query results"),
      notice: trunc(`${extra}No incidents matched this query.`),
      modules: [],
    });
  }
  if (incidents.length === 1) return planGenUI(top, { lens, now, notice: opts.notice ?? null });
  const planned = planGenUI(top, { lens, now });
  return GenerativeUIPayloadSchema.parse({
    ...planned,
    incidentId: top.id,
    title: trunc(opts.title || planned.title),
    notice: trunc(`${extra}Showing the top match of ${incidents.length} incidents.`),
  });
}
