import { z } from "zod";
import { DataClassSchema, JurisdictionTagSchema, VerificationTierSchema } from "./incident";

export const ModuleTypeSchema = z.enum([
  "verification_meter",
  "regulatory_countdown",
  "blast_radius_tree",
  "data_exposure_card",
  "jurisdiction_nexus",
  "signal_velocity_timeline",
  "executive_brief_composer",
]);
export type ModuleType = z.infer<typeof ModuleTypeSchema>;

export const LensSchema = z.enum(["default", "ciso", "dpo", "supply_chain"]);
export type Lens = z.infer<typeof LensSchema>;

const isoDate = z.string().datetime({ offset: true });
const shortText = z.string().max(400);

export const VerificationMeterPropsSchema = z.object({
  tier: VerificationTierSchema,
  title: shortText,
  corroboration: z.object({
    official: z.number().int().nonnegative(),
    press: z.number().int().nonnegative(),
    leakSites: z.number().int().nonnegative(),
    other: z.number().int().nonnegative(),
  }),
  contradictions: z.array(shortText).max(10),
  /** Mandatory and non-dismissible when tier is UNVERIFIED_CLAIM. */
  disclaimer: z.string().nullable(),
});

export const RegulatoryTimerSchema = z.object({
  regime: z.enum(["UK_ICO_72H", "AU_OAIC_30D", "AU_RANSOM_72H"]),
  label: shortText,
  authority: z.enum(["ICO", "OAIC", "ASD / Home Affairs"]),
  startsAt: isoDate,
  deadlineAt: isoDate,
  windowHours: z.number().positive(),
  basis: shortText,
  elapsedNote: shortText,
});
export type RegulatoryTimer = z.infer<typeof RegulatoryTimerSchema>;

export const RegulatoryCountdownPropsSchema = z.object({
  timers: z.array(RegulatoryTimerSchema).min(1).max(3),
  disclaimer: z.literal("Operational tracking aid only — not legal advice."),
});

export const BlastNodeSchema = z.object({
  id: z.string().max(80),
  label: shortText,
  kind: z.enum(["vendor", "cve", "product", "sector", "action"]),
  parentId: z.string().max(80).nullable(),
});
export const BlastRadiusPropsSchema = z.object({
  nodes: z.array(BlastNodeSchema).min(2).max(40),
  actions: z
    .array(z.object({ id: z.string().max(80), text: shortText, appliesTo: z.array(z.string().max(80)) }))
    .max(20),
});

export const DataExposurePropsSchema = z.object({
  basis: z.enum(["verified", "claimed"]),
  items: z
    .array(
      z.object({
        dataClass: DataClassSchema,
        label: shortText,
        steps: z.array(shortText).min(1).max(6),
      }),
    )
    .min(1)
    .max(5),
});

export const NexusSignalKeySchema = z.enum([
  "customer_base",
  "local_entity",
  "cloud_residency",
  "regulatory_nexus",
  "listed_exposure",
  "local_pickup",
]);
export const JurisdictionNexusPropsSchema = z.object({
  tags: z.array(JurisdictionTagSchema),
  signals: z
    .array(z.object({ key: NexusSignalKeySchema, label: shortText, present: z.boolean(), evidence: shortText.nullable() }))
    .length(6),
  trace: z.object({ deterministic: z.array(shortText).max(12), llm: shortText.nullable() }),
});

export const TimelineStageSchema = z.enum(["claim", "press", "vendor", "official"]);
export const SignalVelocityPropsSchema = z.object({
  events: z
    .array(z.object({ at: isoDate, stage: TimelineStageSchema, sourceLabel: shortText, label: shortText }))
    .min(1)
    .max(30),
  timeToConfirmationHours: z.number().nonnegative().nullable(),
  deltas: z.array(shortText).max(5),
});

export const ExecutiveBriefPropsSchema = z.object({
  isUnverified: z.boolean(),
  tabs: z.object({ ciso: z.string().max(3000), dpo: z.string().max(3000), stakeholder: z.string().max(3000) }),
  quarantinedClaims: z.array(shortText).max(10),
});

export const ModuleSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("verification_meter"), priority: z.number().int(), props: VerificationMeterPropsSchema }),
  z.object({ type: z.literal("regulatory_countdown"), priority: z.number().int(), props: RegulatoryCountdownPropsSchema }),
  z.object({ type: z.literal("blast_radius_tree"), priority: z.number().int(), props: BlastRadiusPropsSchema }),
  z.object({ type: z.literal("data_exposure_card"), priority: z.number().int(), props: DataExposurePropsSchema }),
  z.object({ type: z.literal("jurisdiction_nexus"), priority: z.number().int(), props: JurisdictionNexusPropsSchema }),
  z.object({ type: z.literal("signal_velocity_timeline"), priority: z.number().int(), props: SignalVelocityPropsSchema }),
  z.object({ type: z.literal("executive_brief_composer"), priority: z.number().int(), props: ExecutiveBriefPropsSchema }),
]);
export type GenUIModule = z.infer<typeof ModuleSchema>;
export type ModuleProps<T extends ModuleType> = Extract<GenUIModule, { type: T }>["props"];

export const GenerativeUIPayloadSchema = z.object({
  incidentId: z.string().nullable(),
  lens: LensSchema,
  generatedBy: z.enum(["rules", "llm"]),
  generatedAt: isoDate,
  title: shortText,
  notice: shortText.nullable(),
  modules: z.array(ModuleSchema).max(7),
});
export type GenerativeUIPayload = z.infer<typeof GenerativeUIPayloadSchema>;

/** What an LLM may return for layout: an order over module types it is allowed to see. Nothing else. */
export const LlmLayoutSchema = z.object({ order: z.array(ModuleTypeSchema).max(7) });
