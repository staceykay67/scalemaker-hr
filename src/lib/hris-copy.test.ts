import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ABOUT_HRIS_PARAGRAPH,
  ABOUT_LOCATION,
  APPROACH_HRIS_STEP,
  AUDIENCE_PHRASE,
  GRADUATE_LINE,
  ONE_TEAM_BAND,
  STEADY_PARTNER,
  hrisCopyText,
  hrisFaqs,
  hrisFeatures,
  hrisHero,
  hrisModes,
  hrisOneTeam,
  hrisResultsBlock,
  hrisWalkthrough,
} from "@/lib/hris-copy";
import {
  HRIS_INTEREST_HELP,
  HRIS_INTEREST_LABEL,
  HRIS_PILOT_CONTACT_PATH,
  HRIS_PILOT_TOPIC_LABEL,
} from "@/lib/hris-interest";
import { sitemapEntries } from "@/lib/site-sitemap";

describe("HRis page copy", () => {
  it("uses the approved hero and keeps pricing out", () => {
    assert.equal(hrisHero.eyebrow, "Scalemaker HRis");
    assert.equal(
      hrisHero.headline,
      "HR technology built around how businesses actually work."
    );
    assert.equal(hrisHero.primaryCta, "Watch the Scalemaker HRis Demo");
    assert.equal(hrisHero.secondaryCta, "Take the Complimentary HR Assessment");
    assert.match(hrisWalkthrough.note, /complimentary HR Assessment/);

    const text = hrisCopyText();
    assert.equal(/\b(price|prices|pricing|cost)\b|\$\d/i.test(text), false);
    assert.equal(/E-Verify|AI Advisor|SOC 2/i.test(text), false);
    assert.equal(
      hrisFaqs.some((item) => /cost|pric/i.test(item.question + item.answer)),
      false
    );
    assert.equal(
      hrisOneTeam.points[2].body,
      "Stay as long as we fit. Graduate when you outgrow us. Your data is yours to export anytime."
    );
    assert.equal(hrisModes.modes[0].title, "Basic.");
    assert.equal(hrisModes.modes[1].title, "Lite.");
    assert.match(text, /Recruiting and applicant tracking/);
    assert.match(text, /Compliance tracking, dashboards, and exports/);
    assert.equal(hrisFeatures.length, 11);
    assert.equal(
      hrisFeatures.every((feature) => feature.body.length > 0),
      true
    );
  });
});

describe("HRis results block", () => {
  it("uses one neutral line and the learn-more link", () => {
    assert.equal(
      hrisResultsBlock.line,
      "Scalemaker HRis is our HR platform for growing businesses. Use it on its own or alongside our consulting. If your current tools work, we will help you keep them."
    );
    assert.equal(hrisResultsBlock.linkLabel, "Learn about Scalemaker HRis");
    assert.equal(hrisResultsBlock.linkHref, "/hris");
  });
});

describe("HRis interest checkbox", () => {
  it("uses the approved label and helper", () => {
    assert.equal(
      HRIS_INTEREST_LABEL,
      "I'm also interested in seeing Scalemaker HRis, your HR platform."
    );
    assert.equal(
      HRIS_INTEREST_HELP,
      "It's now in early access. If you check this, we can include a short walkthrough on a sample company if you book a paid project-plan consult. Unchecked is fine. It doesn't change your results."
    );
  });
});

describe("positioning lines", () => {
  it("keeps the graduate line and audience phrase", () => {
    assert.equal(GRADUATE_LINE, "Stay as long as we fit. Graduate when you outgrow us.");
    assert.equal(AUDIENCE_PHRASE, "growing businesses, typically from about 10 to 150 employees");
    assert.match(ABOUT_LOCATION, /Arizona/);
    assert.equal(ONE_TEAM_BAND.linkHref, "/services");
    assert.match(ABOUT_HRIS_PARAGRAPH, /Scalemaker HRis/);
    assert.equal(APPROACH_HRIS_STEP, "Scalemaker HRis set up and run with you.");
    assert.equal(/\$\d|\bpricing\b/i.test(hrisCopyText()), false);
    assert.equal(/outsourced HR department/i.test(STEADY_PARTNER), false);
  });
});

describe("sitemap", () => {
  it("includes the public HRis page", () => {
    const paths = sitemapEntries().map((entry) => new URL(entry.url).pathname);
    assert.equal(paths.includes("/hris"), true);
    assert.equal(paths.includes("/about"), true);
    assert.equal(paths.includes("/services"), true);
    assert.equal(paths.includes("/coming-next"), true);
    assert.equal(paths.includes("/faq"), true);
    assert.equal(paths.includes("/privacy"), true);
    assert.equal(paths.includes("/terms"), true);
  });
});

describe("pilot contact link", () => {
  it("opens the contact form with the HRis walk-through topic", () => {
    assert.equal(HRIS_PILOT_CONTACT_PATH, "/contact?topic=hris-pilot");
    assert.equal(HRIS_PILOT_TOPIC_LABEL, "HRis walk through");
  });
});