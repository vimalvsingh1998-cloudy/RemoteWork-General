import { expect, test, type Page } from "@playwright/test";
import { UNVERIFIED_DISCLAIMER } from "../../src/lib/schemas/incident";
import {
  ACME_CLOUDWORKS,
  FIXTURE_INCIDENTS,
  KOOKABURRA_CLAIM,
  KOOKABURRA_UNVERIFIED,
  THAMES_HARBOUR,
  WATTLE_VALLEY,
  filterByJurisdiction,
  mockApis,
  titlePattern,
} from "./fixtures";

/** Tailwind's `lg` breakpoint: below it the workspace shows Signals / Detail tabs instead of two panes. */
const LG_BREAKPOINT = 1024;

async function expectNoHorizontalOverflow(page: Page) {
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), {
      message: "document is wider than the viewport",
    })
    .toBeLessThanOrEqual(0);
}

/** The list has rendered (and the client has hydrated) once the first fixture row is on screen. */
async function waitForSignals(page: Page) {
  await expect(page.getByTestId("signal-item").first()).toBeVisible();
}

function signalItem(page: Page, id: string) {
  return page.locator(`[data-testid="signal-item"][data-incident-id="${id}"]`);
}

test.describe("Layout", () => {
  const viewports = [
    { name: "mobile", width: 375, height: 812 },
    { name: "desktop", width: 1440, height: 900 },
  ] as const;

  for (const vp of viewports) {
    test.describe(`${vp.name} ${vp.width}x${vp.height}`, () => {
      test.use({ viewport: { width: vp.width, height: vp.height } });

      test(`loads the signal stream and opens a detail view without horizontal overflow at ${vp.width}px`, async ({ page }) => {
        await mockApis(page);
        await page.goto("/");

        const isMobile = vp.width < LG_BREAKPOINT;
        const signalsTab = page.getByTestId("mobile-tab-signals");
        if (isMobile) {
          await expect(signalsTab).toBeVisible();
          await signalsTab.click();
          await expect(signalsTab).toHaveAttribute("aria-selected", "true");
        } else {
          await expect(signalsTab).toBeHidden();
        }

        await expect(page.getByTestId("signal-stream")).toBeVisible();
        await waitForSignals(page);
        await expect(page.getByTestId("signal-item")).toHaveCount(FIXTURE_INCIDENTS.length);
        await expectNoHorizontalOverflow(page);

        // Widest view in the fixtures: the cross-border case renders every module, the blast-radius tree included.
        await signalItem(page, ACME_CLOUDWORKS.id).click();
        if (isMobile) {
          await expect(page.getByTestId("mobile-tab-detail")).toHaveAttribute("aria-selected", "true");
        } else {
          await expect(page.getByTestId("signal-stream")).toBeVisible();
        }
        await expect(page.getByTestId("verification_meter")).toBeVisible();
        await expect(page.getByTestId("incident-title")).toHaveText(titlePattern(ACME_CLOUDWORKS));
        await expect(page.getByTestId("executive_brief_composer")).toBeVisible();
        await expectNoHorizontalOverflow(page);
      });
    });
  }
});

test.describe("AU/UK jurisdiction filters", () => {
  test("AU and UK pills show only matching incidents and mark the active pill", async ({ page }) => {
    await mockApis(page);
    await page.goto("/");
    await waitForSignals(page);
    await expect(page.getByTestId("filter-ALL")).toHaveAttribute("aria-pressed", "true");

    const items = page.getByTestId("signal-item");

    await page.getByTestId("filter-AU").click();
    await expect(page.getByTestId("filter-AU")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("filter-UK")).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByTestId("filter-ALL")).toHaveAttribute("aria-pressed", "false");
    const au = filterByJurisdiction(FIXTURE_INCIDENTS, "AU");
    await expect(items).toHaveText(au.map(titlePattern));
    await expect(signalItem(page, WATTLE_VALLEY.id)).toBeVisible();
    await expect(signalItem(page, THAMES_HARBOUR.id)).toHaveCount(0);
    for (const incident of au) {
      expect(incident.jurisdictionTags.some((t) => t === "AU_DOMESTIC" || t === "US_GLOBAL_AU_IMPACT")).toBe(true);
    }

    await page.getByTestId("filter-UK").click();
    await expect(page.getByTestId("filter-UK")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("filter-AU")).toHaveAttribute("aria-pressed", "false");
    const uk = filterByJurisdiction(FIXTURE_INCIDENTS, "UK");
    await expect(items).toHaveText(uk.map(titlePattern));
    await expect(signalItem(page, THAMES_HARBOUR.id)).toBeVisible();
    await expect(signalItem(page, WATTLE_VALLEY.id)).toHaveCount(0);
    await expect(signalItem(page, ACME_CLOUDWORKS.id)).toHaveCount(0);
  });
});

test.describe("UNVERIFIED_CLAIM framing", () => {
  test("an unverified claim is prefixed, carries a non-dismissible disclaimer and keeps claims out of the brief", async ({ page }) => {
    await mockApis(page);
    await page.goto("/");
    await waitForSignals(page);

    const item = signalItem(page, KOOKABURRA_UNVERIFIED.id);
    await expect(item).toHaveText(/^Unverified Claim: /);
    await item.click();
    await expect(item).toHaveAttribute("aria-current", "true");

    await expect(page.getByTestId("incident-title")).toHaveText(/^Unverified Claim: /);
    await expect(page.getByTestId("tier-badge")).toHaveAttribute("data-tier", "UNVERIFIED_CLAIM");

    const banner = page.getByTestId("unverified-banner");
    await expect(banner).toBeVisible();
    await expect(banner).toContainText(UNVERIFIED_DISCLAIMER);
    await expect(banner.getByRole("button")).toHaveCount(0);
    await expect(banner.locator("button, [aria-label*='close' i], [aria-label*='dismiss' i]")).toHaveCount(0);

    const quarantine = page.getByTestId("quarantined-claims");
    await expect(quarantine).toBeVisible();
    await expect(quarantine).toContainText(KOOKABURRA_CLAIM.actor);

    const ciso = page.getByTestId("brief-text-ciso");
    await expect(ciso).toBeVisible();
    await expect(ciso).not.toContainText(KOOKABURRA_CLAIM.actor);
    await expect(ciso).not.toContainText(KOOKABURRA_CLAIM.recordsClaimed.toLocaleString("en-AU"));
    await expect(ciso).not.toContainText(String(KOOKABURRA_CLAIM.recordsClaimed));
  });
});

test.describe("Empty state", () => {
  test("shows the empty state when no incidents match", async ({ page }) => {
    await mockApis(page, { incidents: [] });
    await page.goto("/");

    const empty = page.getByTestId("empty-state");
    await expect(empty).toBeVisible();
    await expect(empty).toContainText("No incidents match these filters.");
    await expect(page.getByTestId("signal-item")).toHaveCount(0);
  });
});

test.describe("Source outage", () => {
  test("a Global Hack Map outage turns the health indicator amber while incidents still render", async ({ page }) => {
    await mockApis(page, { health: "globalhackmap_outage" });
    await page.goto("/");

    const indicator = page.getByTestId("health-indicator");
    await expect(indicator).toHaveAttribute("data-indicator", "amber");
    await expect(indicator).toContainText("Some feeds degraded");

    await waitForSignals(page);
    await expect(page.getByTestId("signal-item")).toHaveCount(FIXTURE_INCIDENTS.length);
    await expect(page.getByTestId("stream-error")).toHaveCount(0);

    await indicator.click();
    const popover = page.locator("#health-popover");
    await expect(popover).toBeVisible();
    await expect(popover.getByRole("listitem").filter({ hasText: "Global Hack Map" })).toContainText("failing");
  });
});

test.describe("Command bar", () => {
  test("Ctrl+K / Cmd+K opens the command bar", async ({ page }) => {
    await mockApis(page);
    await page.goto("/");
    await waitForSignals(page);

    await expect(page.getByTestId("command-bar")).toHaveCount(0);
    await page.keyboard.press("ControlOrMeta+k");
    await expect(page.getByTestId("command-bar")).toBeVisible();
  });
});
