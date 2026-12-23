/** Illustrative scores for Amphibian (fictional), shared by /sample-report and marketing previews. */
export const SAMPLE_OVERALL_PERCENT = 66;
export const SAMPLE_OVERALL_BAND = "Developing";

export const SAMPLE_AREA_SCORES: Record<
  string,
  { percent: number; band: string; lowest?: boolean }
> = {
  foundation: { percent: 73, band: "Developing" },
  leadership: { percent: 60, band: "Growth Constrained" },
  hiring: { percent: 53, band: "Growth Constrained", lowest: true },
  performance: { percent: 67, band: "Developing" },
  systems: { percent: 60, band: "Growth Constrained" },
  growth: { percent: 80, band: "Scale Ready" },
};

export const SCORE_BAND_LEGEND = [
  "80% and above: Scale Ready",
  "65% to 79%: Developing",
  "45% to 64%: Growth Constrained",
  "Below 45%: Foundation at Risk",
] as const;