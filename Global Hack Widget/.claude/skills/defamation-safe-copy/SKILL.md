---
name: defamation-safe-copy
description: Legal and tone guardrail for any text Global Hack Widget shows about a named organisation. Use when writing or reviewing strings in VerificationConfidenceMeter, ExecutiveBriefComposer, SignalStream, incident titles, test fixtures or API responses.
---
# Defamation-Safe Copy

## Rules
1. **Attribute every claim.** Threat-actor assertions are written as the claimant's words: "Group X claims to hold 500k records", never "500k records were stolen".
2. **Prefix unverified titles.** Any `UNVERIFIED_CLAIM` title shown anywhere starts with `Unverified Claim:`. Use `displayTitle()` from `src/lib/schemas/incident.ts`; never build titles by hand.
3. **Fixed disclaimer.** The meter shows, with no close button: "This entry reflects an unverified assertion by a threat actor and has not been confirmed by the named organisation or a regulator."
4. **Schema separation.** `verifiedFacts` only from official or credible sources. Claims live in `claimedFacts`. Never copy a claimed number into a verified field, a headline, or the brief's outbound text.
5. **Quarantine in briefs.** `ExecutiveBriefComposer` builds its tab text from `verifiedFacts` only. Claimed facts sit in a separate amber box, struck through, labelled "Not for external use", and excluded from the copy button.
6. **Disputes.** When an organisation denies a report, show `DISPUTED` with the denial's source; keep the audit trail.
7. **Neutral verbs.** Use "reported", "claimed", "listed on a leak site", "disclosed". Avoid "hacked", "leaked by", "negligent", "exposed customers" unless a regulator or the organisation said so.
8. **Regulatory timers are not advice.** Every countdown carries "Operational tracking aid only — not legal advice."
9. **Fixtures are fictional.** Test fixtures use invented organisations for breach and claim scenarios. Real vendor names appear only in the footprint registry, which states presence, never incidents.

## Review checklist
- Search the diff for `breached`, `hacked`, `stole`, `leaked`: each hit is attributed or removed.
- Every component that prints a title calls `displayTitle()`.
- `grep claimedFacts src/components` shows reads only inside the quarantine box and the meter's contradiction callout.
