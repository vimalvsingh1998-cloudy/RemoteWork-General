import { createElement, type ComponentType, type ReactElement } from "react";
import { ModuleSchema, type GenUIModule, type ModuleProps, type ModuleType } from "@/lib/schemas/genui";
import { VerificationConfidenceMeter } from "./VerificationConfidenceMeter";
import { RegulatoryCountdownStrip } from "./RegulatoryCountdownStrip";
import { SupplyChainBlastRadiusTree } from "./SupplyChainBlastRadiusTree";
import { DataExposureActionCard } from "./DataExposureActionCard";
import { JurisdictionNexusMatrix } from "./JurisdictionNexusMatrix";
import { SignalVelocityTimeline } from "./SignalVelocityTimeline";
import { ExecutiveBriefComposer } from "./ExecutiveBriefComposer";

/** One registry entry: the component is typed against exactly its own module's props. */
export type RegistryEntry<T extends ModuleType> = {
  component: ComponentType<ModuleProps<T>>;
  label: string;
};

export type ModuleRegistry = { [K in ModuleType]: RegistryEntry<K> };

/**
 * The only place a Generative UI module type maps to a component.
 * Nothing produced by a planner or an LLM is ever rendered except through this map,
 * and only after `parseModule` (the Zod runtime guard) has accepted it.
 */
export const MODULE_REGISTRY: ModuleRegistry = {
  verification_meter: { component: VerificationConfidenceMeter, label: "Verification confidence" },
  regulatory_countdown: { component: RegulatoryCountdownStrip, label: "Regulatory countdown" },
  blast_radius_tree: { component: SupplyChainBlastRadiusTree, label: "Supply-chain blast radius" },
  data_exposure_card: { component: DataExposureActionCard, label: "Data exposure actions" },
  jurisdiction_nexus: { component: JurisdictionNexusMatrix, label: "Jurisdiction nexus" },
  signal_velocity_timeline: { component: SignalVelocityTimeline, label: "Signal velocity" },
  executive_brief_composer: { component: ExecutiveBriefComposer, label: "Executive brief" },
};

/** Runtime guard: returns the validated module, or null when the input does not match the schema. */
export function parseModule(raw: unknown): GenUIModule | null {
  const result = ModuleSchema.safeParse(raw);
  return result.success ? result.data : null;
}

export function moduleLabel(type: ModuleType): string {
  return MODULE_REGISTRY[type].label;
}

/**
 * Renders an already-validated module through its registered component.
 * The exhaustive switch keeps each component paired with exactly its own props, with no casts.
 */
export function renderModule(module: GenUIModule): ReactElement {
  const r = MODULE_REGISTRY;
  switch (module.type) {
    case "verification_meter":
      return createElement(r.verification_meter.component, module.props);
    case "regulatory_countdown":
      return createElement(r.regulatory_countdown.component, module.props);
    case "blast_radius_tree":
      return createElement(r.blast_radius_tree.component, module.props);
    case "data_exposure_card":
      return createElement(r.data_exposure_card.component, module.props);
    case "jurisdiction_nexus":
      return createElement(r.jurisdiction_nexus.component, module.props);
    case "signal_velocity_timeline":
      return createElement(r.signal_velocity_timeline.component, module.props);
    case "executive_brief_composer":
      return createElement(r.executive_brief_composer.component, module.props);
    default: {
      const unreachable: never = module;
      throw new Error(`Unregistered module ${JSON.stringify(unreachable)}`);
    }
  }
}
