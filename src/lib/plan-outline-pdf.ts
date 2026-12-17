import PDFKit from "pdfkit";
import { loadPlanOutlineAssets, type PlanOutlineAssets } from "@/lib/plan-outline-assets";
import { EVIDENCE_LABELS_FOOTNOTE, EVIDENCE_SELF_REPORTED_LABEL } from "@/lib/evidence-labels";
import {
  FULL_PLAN_ADDS,
  OUTLINE_PHASES,
  PLAN_OUTLINE_ADDS_HEADING,
  PLAN_OUTLINE_COVER_HEADING,
  PLAN_OUTLINE_COVER_SUB,
  PLAN_OUTLINE_CTA_BODY,
  PLAN_OUTLINE_CTA_HEADING,
  PLAN_OUTLINE_CTA_LABEL,
  PLAN_OUTLINE_FOCUS_HEADING,
  PLAN_OUTLINE_FOOTER_LEGAL,
  PLAN_OUTLINE_INTRO_HEADING,
  PLAN_OUTLINE_PAGE2_KICKER,
  PLAN_OUTLINE_PAGE2_RECAP,
  PLAN_OUTLINE_PHASES_HEADING,
  PLAN_OUTLINE_TAGLINE,
  PLAN_OUTLINE_TITLE,
  areaPercent,
  milestonesForArea,
  outlineIntroBody,
  planOutlineFilename,
  type PlanOutlineInput,
} from "@/lib/plan-outline";

const PDFDocument =
  (PDFKit as unknown as { default?: typeof PDFKit }).default ?? PDFKit;

const PAGE_W = 612;
const PAGE_H = 792;
const INCH = 72;
const MARGIN = 0.6 * INCH;
const FOREST = "#0B422C";
const SAGE = "#85956F";
const INK = "#1A2A22";
const MUTED = "#4A5C52";
const RULE = "#C5CFC4";
const ROW_ALT = "#F3F5F1";
const WHITE = "#FFFFFF";
const DAYS_MUTED = "#5F6E50";
const TABLE_DAYS = "#DCE3D4";
const EVIDENCE_BG = "#E0E4DB";

const FONT = {
  regular: "Montserrat",
  medium: "Montserrat-Medium",
  semibold: "Montserrat-SemiBold",
  bold: "Montserrat-Bold",
} as const;

export type PlanOutlinePdf = {
  bytes: Buffer;
  filename: string;
  focusAreaNames: string[];
  pageCount: number;
};

type DrawCtx = {
  doc: PDFKit.PDFDocument;
  assets: PlanOutlineAssets;
  input: PlanOutlineInput;
  left: number;
  right: number;
  contentW: number;
  compact: boolean;
  pageNo: number;
  pageCount: number;
};

function registerFonts(doc: PDFKit.PDFDocument, assets: PlanOutlineAssets) {
  doc.registerFont(FONT.regular, assets.regular);
  doc.registerFont(FONT.medium, assets.medium);
  doc.registerFont(FONT.semibold, assets.semibold);
  doc.registerFont(FONT.bold, assets.bold);
}

function textHeight(
  doc: PDFKit.PDFDocument,
  text: string,
  font: string,
  size: number,
  width: number,
  lineGap = 1.5
): number {
  doc.font(font).fontSize(size);
  return doc.heightOfString(text, { width, lineGap });
}

function drawText(
  ctx: DrawCtx,
  text: string,
  x: number,
  y: number,
  width: number,
  font: string,
  size: number,
  color: string,
  options?: { align?: "left" | "center" | "right"; lineGap?: number }
): number {
  const lineGap = options?.lineGap ?? 1;
  ctx.doc.font(font).fontSize(size).fillColor(color);
  ctx.doc.text(text, x, y, {
    width,
    lineGap,
    align: options?.align ?? "left",
  });
  return Math.max(size, ctx.doc.y - y);
}

function roundRect(
  doc: PDFKit.PDFDocument,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill?: string,
  stroke?: string,
  lineWidth = 1
) {
  doc.save();
  doc.lineWidth(lineWidth);
  if (fill && stroke) {
    doc.roundedRect(x, y, w, h, r).fillAndStroke(fill, stroke);
  } else if (fill) {
    doc.roundedRect(x, y, w, h, r).fill(fill);
  } else if (stroke) {
    doc.roundedRect(x, y, w, h, r).stroke(stroke);
  }
  doc.restore();
}

function drawHeader(ctx: DrawCtx): number {
  const { doc, assets, input, left, right, contentW } = ctx;
  const top = 0.45 * INCH;
  const logoH = 0.42 * INCH;
  const logoW = logoH * (1519 / 208);
  doc.image(assets.logo, left, top - 4, { height: logoH, width: Math.min(logoW, contentW * 0.55) });
  const tagY = top - 4 + logoH + 2;
  doc.font(FONT.regular).fontSize(7).fillColor(SAGE).text(PLAN_OUTLINE_TAGLINE, left, tagY, {
    lineBreak: false,
  });
  doc
    .font(FONT.semibold)
    .fontSize(13)
    .fillColor(FOREST)
    .text(PLAN_OUTLINE_TITLE, left, top - 2, {
      width: contentW,
      align: "right",
      lineBreak: false,
    });
  doc
    .font(FONT.medium)
    .fontSize(8)
    .fillColor(SAGE)
    .text(`Prepared for ${input.preparedFor}`, left, top + 14, {
      width: contentW,
      align: "right",
      lineBreak: false,
    });
  const ruleY = tagY + 12;
  doc.save();
  doc.strokeColor(FOREST).lineWidth(1.5).moveTo(left, ruleY).lineTo(right, ruleY).stroke();
  doc.restore();
  return ruleY;
}

function drawEvidenceLabel(
  ctx: DrawCtx,
  x: number,
  y: number,
  align: "left" | "right" = "left"
): number {
  const { doc } = ctx;
  const label = EVIDENCE_SELF_REPORTED_LABEL;
  doc.font(FONT.medium).fontSize(7);
  const w = doc.widthOfString(label) + 10;
  const h = 12;
  const bx = align === "right" ? x - w : x;
  roundRect(doc, bx, y, w, h, 3, EVIDENCE_BG);
  doc
    .font(FONT.medium)
    .fontSize(7)
    .fillColor(FOREST)
    .text(label, bx + 5, y + 2.5, { lineBreak: false });
  return h;
}

function drawEvidenceFootnote(ctx: DrawCtx, y: number): number {
  return drawText(ctx, EVIDENCE_LABELS_FOOTNOTE, ctx.left, y, ctx.contentW, FONT.regular, 6.5, MUTED, {
    lineGap: 0.6,
  });
}

function drawFooter(ctx: DrawCtx) {
  const { doc, input, left, right } = ctx;
  const lineY = PAGE_H - 0.42 * INCH;
  doc.save();
  doc.strokeColor(RULE).lineWidth(0.6).moveTo(left, lineY).lineTo(right, lineY).stroke();
  doc.restore();
  const textY = PAGE_H - 0.26 * INCH - 7;
  doc.font(FONT.regular).fontSize(7).fillColor(MUTED);
  doc.text(
    `Scalemaker HR  |  Prepared for ${input.preparedFor}  |  ${PLAN_OUTLINE_FOOTER_LEGAL}`,
    left,
    textY,
    { lineBreak: false }
  );
  doc.text(`Page ${ctx.pageNo} of ${ctx.pageCount}`, left, textY, {
    width: ctx.contentW,
    align: "right",
    lineBreak: false,
  });
}

function sectionTitle(ctx: DrawCtx, text: string, y: number): number {
  drawText(ctx, text, ctx.left, y, ctx.contentW, FONT.semibold, 12, FOREST, { lineGap: 2 });
  return y + 18;
}

function drawFocusTiles(ctx: DrawCtx, y: number): number {
  const { doc, input, left, contentW, compact } = ctx;
  const focus = input.focusAreaNames;
  const gap = compact ? 8 : 10;
  const tw = (contentW - gap * (focus.length - 1)) / focus.length;
  const stacked = focus.length >= 4;
  const th = 50;
  for (let i = 0; i < focus.length; i += 1) {
    const name = focus[i];
    const x = left + i * (tw + gap);
    roundRect(doc, x, y, tw, th, 6, ROW_ALT, RULE, 0.8);
    doc.save();
    doc.rect(x, y, 5, th).fill(FOREST);
    doc.restore();
    doc.font(FONT.medium).fontSize(7.5).fillColor(SAGE).text(`FOCUS AREA ${i + 1}`, x + 16, y + 8, {
      lineBreak: false,
    });
    const percent = areaPercent(input, name);
    if (stacked) {
      if (percent !== null) {
        doc
          .font(FONT.bold)
          .fontSize(14)
          .fillColor(FOREST)
          .text(`${percent}%`, x + 8, y + 6, {
            width: tw - 16,
            align: "right",
            lineBreak: false,
          });
        drawEvidenceLabel(ctx, x + tw - 8, y + 22, "right");
      }
      drawText(ctx, name, x + 14, y + 24, tw - 24, FONT.semibold, 8.5, FOREST, { lineGap: 0.5 });
    } else {
      const scoreW = 58;
      drawText(ctx, name, x + 16, y + 22, tw - 20 - scoreW, FONT.semibold, 10, FOREST, {
        lineGap: 1,
      });
      if (percent !== null) {
        doc
          .font(FONT.bold)
          .fontSize(20)
          .fillColor(FOREST)
          .text(`${percent}%`, x + 8, y + 18, {
            width: tw - 20,
            align: "right",
            lineBreak: false,
          });
        drawEvidenceLabel(ctx, x + tw - 8, y + 38, "right");
      }
    }
  }
  return y + th;
}

function drawMilestonesTable(ctx: DrawCtx, y: number): number {
  const { doc, input, left, right, contentW, compact } = ctx;
  const areaW = 1.75 * INCH;
  const colW = (contentW - areaW) / 3;
  const hh = 34;
  const cellPad = compact ? 6 : 12;
  const areaSize = compact ? 9 : 9.5;
  const cellSize = compact ? 8.5 : 9;
  const cellGap = compact ? 0.5 : 1;

  doc.save();
  doc.rect(left, y, contentW, hh).fill(FOREST);
  doc.restore();
  drawText(ctx, "Focus area", left + 8, y + 10, areaW - 12, FONT.semibold, 9, WHITE);
  for (let j = 0; j < OUTLINE_PHASES.length; j += 1) {
    const phase = OUTLINE_PHASES[j];
    const x = left + areaW + j * colW;
    drawText(ctx, phase.name, x, y + 5, colW, FONT.semibold, 9.5, WHITE, { align: "center" });
    doc.font(FONT.regular).fontSize(7.5).fillColor(TABLE_DAYS).text(phase.days, x, y + 20, {
      width: colW,
      align: "center",
      lineBreak: false,
    });
  }
  y += hh;

  for (let i = 0; i < input.focusAreaNames.length; i += 1) {
    const name = input.focusAreaNames[i];
    const ms = milestonesForArea(name);
    const texts = [ms.Stabilize, ms.Build, ms.Embed];
    const nameH = textHeight(ctx.doc, name, FONT.semibold, areaSize, areaW - 16, cellGap);
    const cellHs = texts.map((text) =>
      textHeight(ctx.doc, text, FONT.regular, cellSize, colW - 16, cellGap)
    );
    const rh = Math.max(nameH, ...cellHs) + cellPad;
    if (i % 2 === 1) {
      doc.save();
      doc.rect(left, y, contentW, rh).fill(ROW_ALT);
      doc.restore();
    }
    drawText(ctx, name, left + 8, y + 7, areaW - 16, FONT.semibold, areaSize, FOREST, {
      lineGap: cellGap,
    });
    for (let j = 0; j < texts.length; j += 1) {
      const x = left + areaW + j * colW;
      drawText(ctx, texts[j], x + 8, y + 7, colW - 16, FONT.regular, cellSize, INK, {
        lineGap: cellGap,
      });
    }
    y += rh;
    doc.save();
    doc.strokeColor(RULE).lineWidth(0.6).moveTo(left, y).lineTo(right, y).stroke();
    doc.restore();
  }
  return y;
}

function drawFocusRecap(ctx: DrawCtx, y: number): number {
  const { doc, input, left, contentW } = ctx;
  y += drawText(ctx, PLAN_OUTLINE_PAGE2_RECAP, left, y, contentW, FONT.regular, 10, INK, {
    lineGap: 2,
  });
  y += 10;
  const focus = input.focusAreaNames;
  const gap = 8;
  const tw = (contentW - gap * (focus.length - 1)) / focus.length;
  const th = 48;
  for (let i = 0; i < focus.length; i += 1) {
    const name = focus[i];
    const x = left + i * (tw + gap);
    roundRect(doc, x, y, tw, th, 6, ROW_ALT, RULE, 0.8);
    doc.save();
    doc.rect(x, y, 5, th).fill(FOREST);
    doc.restore();
    const percent = areaPercent(input, name);
    if (percent !== null) {
      doc
        .font(FONT.bold)
        .fontSize(12)
        .fillColor(FOREST)
        .text(`${percent}%`, x + 8, y + 6, { width: tw - 16, align: "right", lineBreak: false });
    }
    drawText(ctx, name, x + 12, y + 22, tw - 20, FONT.semibold, 8, FOREST, { lineGap: 0.4 });
  }
  return y + th;
}

function drawPhases(ctx: DrawCtx, y: number, spacious = false): number {
  const { doc, left, contentW, compact } = ctx;
  const gap = compact && !spacious ? 8 : 10;
  const pw = (contentW - 2 * gap) / 3;
  const ph = spacious ? 56 : 48;
  for (let j = 0; j < OUTLINE_PHASES.length; j += 1) {
    const phase = OUTLINE_PHASES[j];
    const x = left + j * (pw + gap);
    roundRect(doc, x, y, pw, ph, 6, phase.fill);
    doc.font(FONT.semibold).fontSize(11).fillColor(FOREST).text(phase.name, x + 12, y + 8, {
      lineBreak: false,
    });
    doc.font(FONT.medium).fontSize(8).fillColor(DAYS_MUTED).text(phase.days, x, y + 9, {
      width: pw - 12,
      align: "right",
      lineBreak: false,
    });
    drawText(ctx, phase.description, x + 10, y + 26, pw - 20, FONT.regular, 8.5, INK, { lineGap: 0.5 });
  }
  for (let j = 0; j < 2; j += 1) {
    const x = left + (j + 1) * pw + j * gap + gap / 2;
    const yy = y + ph / 2;
    doc.save();
    doc.fillColor(SAGE);
    doc.moveTo(x - 3, yy + 4).lineTo(x + 3, yy).lineTo(x - 3, yy - 4).closePath().fill();
    doc.restore();
  }
  return y + ph;
}

function drawAdds(ctx: DrawCtx, y: number): number {
  const { doc, left, contentW } = ctx;
  const ncols = 3;
  const rows = Math.ceil(FULL_PLAN_ADDS.length / ncols);
  const rowH = ctx.compact ? 32 : 36;
  const boxH = rows * rowH + 8;
  roundRect(doc, left, y, contentW, boxH, 6, undefined, SAGE, 1);
  const colW = (contentW - 24) / ncols;
  for (let k = 0; k < FULL_PLAN_ADDS.length; k += 1) {
    const item = FULL_PLAN_ADDS[k];
    const col = k % ncols;
    const row = Math.floor(k / ncols);
    const x = left + 12 + col * colW;
    const yy = y + 10 + row * rowH;
    doc.save();
    doc.circle(x + 4, yy + 6, 3).fill(SAGE);
    doc.restore();
    drawText(ctx, item.title, x + 14, yy, colW - 22, FONT.semibold, 9.5, FOREST, { lineGap: 1 });
    drawText(ctx, item.detail, x + 14, yy + 13, colW - 22, FONT.regular, 8.5, INK, { lineGap: 1 });
  }
  return y + boxH;
}

function drawCta(ctx: DrawCtx, y: number): number {
  const { doc, input, left, right, contentW } = ctx;
  const ctaH = 64;
  roundRect(doc, left, y, contentW, ctaH, 8, FOREST);
  const label = PLAN_OUTLINE_CTA_LABEL;
  doc.font(FONT.semibold).fontSize(9.5);
  const bw = doc.widthOfString(label) + 28;
  const bx = right - 18 - bw;
  const by = y + ctaH / 2 - 13;
  const textW = Math.max(120, bx - left - 18 - 16);
  doc.font(FONT.semibold).fontSize(12.5).fillColor(WHITE).text(PLAN_OUTLINE_CTA_HEADING, left + 18, y + 10, {
    lineBreak: false,
  });
  drawText(ctx, PLAN_OUTLINE_CTA_BODY, left + 18, y + 28, textW, FONT.regular, 9, WHITE, {
    lineGap: 1,
  });
  roundRect(doc, bx, by, bw, 26, 6, WHITE);
  doc.font(FONT.semibold).fontSize(9.5).fillColor(FOREST).text(label, bx, by + 7, {
    width: bw,
    align: "center",
    lineBreak: false,
  });
  doc.link(bx, by, bw, 26, input.resultsUrl);
  return y + ctaH;
}

function closingBlockHeight(compact: boolean, includePhases: boolean): number {
  const rows = Math.ceil(FULL_PLAN_ADDS.length / 3);
  const addsH = rows * (compact ? 32 : 36) + 8;
  const ctaH = 64;
  const phasesH = includePhases ? 16 + 4 + 48 + 8 : 0;
  return phasesH + 16 + 4 + addsH + 10 + ctaH + 12;
}

function startPage2(ctx: DrawCtx): number {
  ctx.pageCount = 2;
  drawFooter(ctx);
  ctx.doc.addPage({ size: "LETTER", margin: 0 });
  ctx.pageNo = 2;
  return drawHeader(ctx) + 12;
}

function drawDocument(ctx: DrawCtx) {
  const { input, left, contentW, compact } = ctx;
  let y = drawHeader(ctx) + 14;
  if (input.trackTitle) {
    y += drawText(ctx, input.trackTitle, left, y, contentW, FONT.bold, 11, FOREST, {
      lineGap: 1,
    });
    y += 4;
  }
  if (input.trackNote) {
    y += drawText(ctx, input.trackNote, left, y, contentW, FONT.regular, 9, MUTED, {
      lineGap: 1.2,
    });
    y += 6;
  }
  y += drawText(ctx, PLAN_OUTLINE_INTRO_HEADING, left, y, contentW, FONT.semibold, 15, FOREST, {
    lineGap: 2,
  });
  y += 6;
  y += drawText(ctx, outlineIntroBody(input), left, y, contentW + 8, FONT.regular, 10, INK, {
    lineGap: 3,
  });
  y += 2;
  drawEvidenceLabel(ctx, left, y);
  y += 13;
  y += compact ? 2 : 6;
  y = sectionTitle(ctx, PLAN_OUTLINE_FOCUS_HEADING, y);
  y += 4;
  y = drawFocusTiles(ctx, y);
  y += 4;
  y += drawEvidenceFootnote(ctx, y);
  y += compact ? 4 : 8;
  y = sectionTitle(ctx, PLAN_OUTLINE_COVER_HEADING, y);
  y += drawText(ctx, PLAN_OUTLINE_COVER_SUB, left, y, contentW, FONT.regular, 9, MUTED, {
    lineGap: 1.5,
  });
  y += 6;
  y = drawMilestonesTable(ctx, y);

  const footerLimit = PAGE_H - 0.5 * INCH;
  const needed = 12 + closingBlockHeight(compact, true);
  const closingFits = y + needed <= footerLimit;
  if (!closingFits) {
    y = startPage2(ctx);
    y += drawText(ctx, PLAN_OUTLINE_PAGE2_KICKER, left, y, contentW, FONT.regular, 10.5, INK, {
      lineGap: 2,
    });
    y += 14;
    y = drawFocusRecap(ctx, y);
    y += 18;
  } else {
    y += compact ? 6 : 11;
  }

  y = sectionTitle(ctx, PLAN_OUTLINE_PHASES_HEADING, y);
  y += 4;
  y = drawPhases(ctx, y, !closingFits);
  y += closingFits ? (compact ? 6 : 11) : 16;
  y = sectionTitle(ctx, PLAN_OUTLINE_ADDS_HEADING, y);
  y += 4;
  y = drawAdds(ctx, y);
  y += closingFits ? (compact ? 6 : 11) : 16;
  drawCta(ctx, y);
  drawFooter(ctx);
}

export async function buildMultiCompanyPlanOutlinePdf(
  inputs: PlanOutlineInput[],
  assets: PlanOutlineAssets = loadPlanOutlineAssets()
): Promise<PlanOutlinePdf> {
  if (!inputs.length) {
    throw new Error("At least one outline track is required.");
  }
  const primary = inputs[0]!;
  const date = primary.date ?? new Date();
  const filename = planOutlineFilename(primary.preparedFor, date, primary.timeZone);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "LETTER",
      margin: 0,
      info: {
        Title: `${primary.preparedFor} - ${PLAN_OUTLINE_TITLE}`,
        Author: "Scalemaker HR",
        Creator: "Scalemaker HR",
      },
    });
    const chunks: Buffer[] = [];
    registerFonts(doc, assets);
    const left = MARGIN;
    const right = PAGE_W - MARGIN;
    const ctx: DrawCtx = {
      doc,
      assets,
      input: primary,
      left,
      right,
      contentW: right - left,
      compact: primary.focusAreaNames.length >= 3,
      pageNo: 1,
      pageCount: 1,
    };
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("error", reject);
    doc.on("end", () => {
      resolve({
        bytes: Buffer.concat(chunks),
        filename,
        focusAreaNames: inputs.flatMap((item) => item.focusAreaNames),
        pageCount: ctx.pageCount,
      });
    });
    try {
      for (let index = 0; index < inputs.length; index += 1) {
        const track = inputs[index]!;
        if (index > 0) {
          doc.addPage({ size: "LETTER", margin: 0 });
          ctx.pageNo += 1;
          ctx.pageCount = Math.max(ctx.pageCount, ctx.pageNo);
        }
        ctx.input = track;
        ctx.compact = track.focusAreaNames.length >= 3;
        drawDocument(ctx);
      }
      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

export async function buildPlanOutlinePdf(
  input: PlanOutlineInput,
  assets: PlanOutlineAssets = loadPlanOutlineAssets()
): Promise<PlanOutlinePdf> {
  const date = input.date ?? new Date();
  const filename = planOutlineFilename(input.preparedFor, date, input.timeZone);
  const compact = input.focusAreaNames.length >= 3;

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "LETTER",
      margin: 0,
      info: {
        Title: `${input.preparedFor} - ${PLAN_OUTLINE_TITLE}`,
        Author: "Scalemaker HR",
        Creator: "Scalemaker HR",
      },
    });
    const chunks: Buffer[] = [];
    registerFonts(doc, assets);
    const left = MARGIN;
    const right = PAGE_W - MARGIN;
    const ctx: DrawCtx = {
      doc,
      assets,
      input,
      left,
      right,
      contentW: right - left,
      compact,
      pageNo: 1,
      pageCount: 1,
    };
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("error", reject);
    doc.on("end", () => {
      resolve({
        bytes: Buffer.concat(chunks),
        filename,
        focusAreaNames: input.focusAreaNames,
        pageCount: ctx.pageCount,
      });
    });
    try {
      drawDocument(ctx);
      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

export async function tryBuildMultiCompanyPlanOutlineAttachment(
  inputs: PlanOutlineInput[],
  build: typeof buildMultiCompanyPlanOutlinePdf = buildMultiCompanyPlanOutlinePdf
): Promise<{ filename: string; content: string; content_type: string } | null> {
  try {
    const pdf = await build(inputs);
    return {
      filename: pdf.filename,
      content: pdf.bytes.toString("base64"),
      content_type: "application/pdf",
    };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.error(`Plan outline PDF failed; sending results email without attachment. ${detail}`);
    return null;
  }
}

export async function tryBuildPlanOutlineAttachment(
  input: PlanOutlineInput,
  build: typeof buildPlanOutlinePdf = buildPlanOutlinePdf
): Promise<{ filename: string; content: string; content_type: string } | null> {
  try {
    const pdf = await build(input);
    return {
      filename: pdf.filename,
      content: pdf.bytes.toString("base64"),
      content_type: "application/pdf",
    };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.error(`Plan outline PDF failed; sending results email without attachment. ${detail}`);
    return null;
  }
}
