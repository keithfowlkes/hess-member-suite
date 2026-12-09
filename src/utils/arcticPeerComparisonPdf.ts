import type jsPDF from 'jspdf';
import { peerStanding, type RiskLevel, type StandingTone } from '@/lib/arcticSecurity';
import type { ArcticPeerComparison, PeerMeasure, PeerMeasureKey } from '@/hooks/useArcticPeerComparison';

// Vector drawing of the peer comparison report (no page screenshots), per the portal's PDF standard.
// Pure of browser APIs so it can be rendered and checked outside the app.

export interface PeerReportOptions {
  /** Font family already registered on the document, with normal and bold styles. */
  fontFamily?: string;
  logo?: { dataUrl: string; width: number; height: number; format: 'PNG' | 'JPEG' } | null;
  generatedAt?: Date;
}

type RGB = [number, number, number];

const NAVY: RGB = [12, 35, 64];
const INK: RGB = [31, 41, 55];
const MUTED: RGB = [100, 110, 125];
const LINE: RGB = [221, 226, 233];
const PANEL: RGB = [244, 246, 249];
const TONE_COLOR: Record<StandingTone, RGB> = {
  good: [22, 128, 61], middle: [180, 120, 8], attention: [200, 38, 38],
};
const TONE_FILL: Record<StandingTone, RGB> = {
  good: [220, 245, 228], middle: [253, 243, 205], attention: [253, 226, 226],
};
const RISK_COLOR: Record<RiskLevel, RGB> = {
  Low: [34, 160, 80], Medium: [224, 168, 20], High: [234, 110, 30], Critical: [215, 50, 50],
};
const RISK_LEVELS: RiskLevel[] = ['Low', 'Medium', 'High', 'Critical'];
const RISK_RANGE: Record<RiskLevel, string> = {
  Low: '10 events or fewer', Medium: '11 to 100 events', High: '101 to 200 events', Critical: 'More than 200 events',
};

const MEASURES: { key: PeerMeasureKey; label: string; hideWhenEmpty?: boolean }[] = [
  { key: 'total', label: 'Total events' },
  { key: 'unique_events', label: 'Unique events' },
  { key: 'public_exposure', label: 'Public exposure' },
  { key: 'known_vulnerabilities', label: 'Known vulnerabilities' },
  { key: 'suspected_compromise', label: 'Suspected compromise' },
  { key: 'urgency_critical', label: 'Critical urgency', hideWhenEmpty: true },
  { key: 'urgency_high', label: 'High urgency' },
  { key: 'urgency_medium', label: 'Medium urgency' },
  { key: 'urgency_low', label: 'Low urgency' },
];

const AREA_NOTES: { key: PeerMeasureKey; title: string; meaning: string }[] = [
  {
    key: 'public_exposure', title: 'Public exposure',
    meaning: 'Services, ports or devices on your network that can be reached from the Internet. Each one adds to the surface an attacker can probe, whether or not a specific weakness has been found.',
  },
  {
    key: 'known_vulnerabilities', title: 'Known vulnerabilities',
    meaning: 'Internet-facing services with a specific, publicly documented weakness (usually a CVE). These are the observations most directly open to exploitation and are normally resolved by patching or reconfiguration.',
  },
  {
    key: 'suspected_compromise', title: 'Suspected compromise',
    meaning: 'Activity suggesting a host may already be infected or misused, such as malware communication, scanning or spam. Any count above zero deserves prompt investigation.',
  },
];

const num = (value: number) => Number(value ?? 0).toLocaleString('en-US', { maximumFractionDigits: 1 });

export function formatReportPeriod(period?: string | null): string {
  if (!period) return '';
  const [year, month] = period.split('-');
  const names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const name = names[Number(month) - 1];
  return name ? `${name} ${year}` : period;
}

export function peerReportFileName(data: ArcticPeerComparison): string {
  const slug = (data.organization ?? 'institution').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return `HESS-Security-Comparison-${slug}-${data.period ?? 'report'}.pdf`;
}

/** Plain-language sentence for one measure, used in the summary and the findings. */
export function measureSentence(label: string, m: PeerMeasure): string {
  const typical = `the typical institution has ${num(m.median)} and the average is ${num(m.average)}`;
  if (m.mine === 0) {
    return `${label}: none recorded for your institution this period (${typical}).`;
  }
  const standing = m.percent_better >= m.percent_worse
    ? `fewer than ${Math.round(m.percent_better)}% of other institutions`
    : `more than ${Math.round(m.percent_worse)}% of other institutions`;
  return `${label}: ${num(m.mine)} for your institution, ${standing}; ${typical}.`;
}

export function drawArcticPeerComparisonPdf(pdf: jsPDF, data: ArcticPeerComparison, options: PeerReportOptions = {}) {
  const measures = data.measures;
  if (!data.available || !measures) throw new Error('No comparison data to report.');

  const family = options.fontFamily ?? 'helvetica';
  const generatedAt = options.generatedAt ?? new Date();
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 48;
  const right = pageWidth - margin;
  const width = pageWidth - margin * 2;
  const bottom = pageHeight - 60;
  const org = data.organization ?? 'Your institution';
  const period = formatReportPeriod(data.period);
  const others = Math.max(0, (data.org_count ?? 0) - 1);
  let y = 0;

  const text = (
    value: string | string[], x: number, yy: number, size: number,
    opts: { bold?: boolean; color?: RGB; align?: 'left' | 'center' | 'right' } = {},
  ) => {
    pdf.setFont(family, opts.bold ? 'bold' : 'normal');
    pdf.setFontSize(size);
    const [r, g, b] = opts.color ?? INK;
    pdf.setTextColor(r, g, b);
    pdf.text(value, x, yy, { align: opts.align ?? 'left' });
  };
  const wrap = (value: string, maxWidth: number, size: number, bold = false): string[] => {
    pdf.setFont(family, bold ? 'bold' : 'normal');
    pdf.setFontSize(size);
    return pdf.splitTextToSize(value, maxWidth) as string[];
  };
  const fill = (c: RGB) => pdf.setFillColor(c[0], c[1], c[2]);
  const stroke = (c: RGB) => pdf.setDrawColor(c[0], c[1], c[2]);
  const ensure = (needed: number) => {
    if (y + needed > bottom) { pdf.addPage(); y = 64; }
  };
  const paragraph = (value: string, size = 10, color: RGB = INK, x = margin, maxWidth = width) => {
    const lines = wrap(value, maxWidth, size);
    const lineHeight = size * 1.35;
    ensure(lines.length * lineHeight);
    text(lines, x, y, size, { color });
    y += lines.length * lineHeight;
  };
  const heading = (title: string) => {
    ensure(60);
    y += 10;
    text(title, margin, y, 13, { bold: true, color: NAVY });
    y += 6;
    stroke(NAVY); pdf.setLineWidth(1.2); pdf.line(margin, y, margin + 36, y);
    stroke(LINE); pdf.setLineWidth(0.6); pdf.line(margin + 36, y, right, y);
    y += 16;
  };
  const bullet = (value: string, color: RGB = NAVY) => {
    const lines = wrap(value, width - 16, 10);
    ensure(lines.length * 14 + 4);
    fill(color); pdf.circle(margin + 4, y - 3.2, 2, 'F');
    text(lines, margin + 16, y, 10);
    y += lines.length * 14 + 4;
  };

  pdf.setLineHeightFactor(1.35);

  // ── Cover header ──
  fill(NAVY); pdf.rect(0, 0, pageWidth, 132, 'F');
  let titleX = margin;
  if (options.logo) {
    const ratio = Math.min(64 / options.logo.width, 64 / options.logo.height);
    const w = options.logo.width * ratio; const h = options.logo.height * ratio;
    fill([255, 255, 255]); pdf.roundedRect(margin, 34, 76, 76, 6, 6, 'F');
    pdf.addImage(options.logo.dataUrl, options.logo.format, margin + (76 - w) / 2, 34 + (76 - h) / 2, w, h, undefined, 'FAST');
    titleX = margin + 92;
  }
  text('HESS CONSORTIUM  |  MEMBER SECURITY', titleX, 54, 8.5, { bold: true, color: [170, 190, 215] });
  text('Security Posture Peer Comparison', titleX, 80, 21, { bold: true, color: [255, 255, 255] });
  text('Arctic Security Monitoring', titleX, 100, 11, { color: [215, 225, 238] });

  y = 160;
  text(org, margin, y, 16, { bold: true });
  y += 18;
  text(`Reporting period: ${period}`, margin, y, 10, { color: MUTED });
  text(
    `Generated ${generatedAt.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`,
    right, y, 10, { color: MUTED, align: 'right' },
  );
  y += 14;
  text(`Compared with ${others.toLocaleString('en-US')} other HESS institutions (anonymous, combined figures)`, margin, y, 10, { color: MUTED });
  y += 18;

  // ── Key figures ──
  const total = measures.total;
  const totalStanding = peerStanding(total.mine, total.percent_better, total.percent_worse);
  const tiles: { label: string; value: string; note: string; color: RGB }[] = [
    { label: 'TOTAL EVENTS', value: num(total.mine), note: `Typical: ${num(total.median)}`, color: INK },
    { label: 'UNIQUE EVENTS', value: num(measures.unique_events.mine), note: `Typical: ${num(measures.unique_events.median)}`, color: INK },
    {
      label: 'RISK LEVEL', value: data.my_risk_level ?? '-',
      note: data.my_risk_level ? RISK_RANGE[data.my_risk_level] : '',
      color: data.my_risk_level ? RISK_COLOR[data.my_risk_level] : INK,
    },
    { label: 'OVERALL STANDING', value: totalStanding.label, note: 'Based on total events', color: TONE_COLOR[totalStanding.tone] },
  ];
  const gap = 10;
  const tileW = (width - gap * 3) / 4;
  tiles.forEach((tile, i) => {
    const x = margin + i * (tileW + gap);
    fill(PANEL); stroke(LINE); pdf.setLineWidth(0.6);
    pdf.roundedRect(x, y, tileW, 66, 5, 5, 'FD');
    text(tile.label, x + 10, y + 17, 7.5, { bold: true, color: MUTED });
    const size = tile.value.length > 14 ? 9.5 : tile.value.length > 9 ? 13 : 19;
    text(tile.value, x + 10, y + 41, size, { bold: true, color: tile.color });
    text(tile.note, x + 10, y + 56, 8, { color: MUTED });
  });
  y += 66 + 12;

  // ── Executive summary ──
  heading('Executive summary');
  const summary = total.mine === 0
    ? `${org} had no security events recorded by Arctic Security in ${period}.`
    : total.percent_better >= total.percent_worse
      ? `In ${period}, ${org} recorded ${num(total.mine)} security events, fewer than ${Math.round(total.percent_better)}% of the other institutions in the feed.`
      : `In ${period}, ${org} recorded ${num(total.mine)} security events, more than ${Math.round(total.percent_worse)}% of the other institutions in the feed.`;
  paragraph(
    `${summary} The typical (median) institution recorded ${num(total.median)} events and the average was ${num(total.average)}. `
    + `The average is pulled upward by a small number of institutions with very high counts, so the median is the fairer point of comparison.`,
  );
  y += 4;

  const shown = MEASURES.filter(({ key, hideWhenEmpty }) => {
    const m = measures[key];
    return m && !(hideWhenEmpty && m.mine === 0 && m.average === 0);
  });
  const detail = shown.filter(({ key }) => key !== 'total' && key !== 'unique_events');
  const standingOf = (key: PeerMeasureKey) => {
    const m = measures[key];
    return peerStanding(m.mine, m.percent_better, m.percent_worse);
  };
  const strengths = detail.filter(({ key }) => standingOf(key).tone === 'good');
  const attention = detail.filter(({ key }) => standingOf(key).tone === 'attention');

  if (strengths.length) {
    bullet(`Compares well: ${strengths.map((s) => s.label.toLowerCase()).join(', ')}.`, TONE_COLOR.good);
  }
  if (attention.length) {
    bullet(`Higher than most institutions: ${attention.map((s) => s.label.toLowerCase()).join(', ')}.`, TONE_COLOR.attention);
  }
  if (!strengths.length && !attention.length) {
    bullet('Your institution sits in the middle range of institutions on every measure.', TONE_COLOR.middle);
  }
  if (data.my_risk_level && data.risk_levels) {
    const same = data.risk_levels[data.my_risk_level] ?? 0;
    bullet(
      `Risk level ${data.my_risk_level} (${RISK_RANGE[data.my_risk_level].toLowerCase()}), shared by ${same.toLocaleString('en-US')} of ${(data.org_count ?? 0).toLocaleString('en-US')} institutions including yours.`,
      RISK_COLOR[data.my_risk_level],
    );
  }

  // ── Detailed table ──
  heading('Detailed comparison');
  const cols = [
    { title: 'Measure', w: 0.225, align: 'left' as const },
    { title: 'Yours', w: 0.105, align: 'right' as const },
    { title: 'Lower quarter', w: 0.125, align: 'right' as const },
    { title: 'Typical', w: 0.105, align: 'right' as const },
    { title: 'Upper quarter', w: 0.125, align: 'right' as const },
    { title: 'Average', w: 0.105, align: 'right' as const },
    { title: 'Your standing', w: 0.21, align: 'left' as const },
  ];
  const rowH = 21;
  ensure(rowH * (shown.length + 1) + 30);
  const colX: number[] = [];
  cols.reduce((x, c) => { colX.push(x); return x + c.w * width; }, margin);
  const cellX = (i: number) => (cols[i].align === 'right' ? colX[i] + cols[i].w * width - 8 : colX[i] + 8);

  fill(NAVY); pdf.rect(margin, y, width, rowH, 'F');
  cols.forEach((c, i) => text(c.title, cellX(i), y + 14, 8.5, { bold: true, color: [255, 255, 255], align: c.align }));
  y += rowH;
  shown.forEach(({ key, label }, index) => {
    const m = measures[key];
    const standing = peerStanding(m.mine, m.percent_better, m.percent_worse);
    if (index % 2 === 1) { fill(PANEL); pdf.rect(margin, y, width, rowH, 'F'); }
    const headline = key === 'total' || key === 'unique_events';
    text(label, cellX(0), y + 14, 9.5, { bold: headline });
    text(num(m.mine), cellX(1), y + 14, 9.5, { bold: true, align: 'right' });
    text(num(m.p25), cellX(2), y + 14, 9.5, { align: 'right', color: MUTED });
    text(num(m.median), cellX(3), y + 14, 9.5, { align: 'right' });
    text(num(m.p75), cellX(4), y + 14, 9.5, { align: 'right', color: MUTED });
    text(num(m.average), cellX(5), y + 14, 9.5, { align: 'right' });
    pdf.setFont(family, 'bold'); pdf.setFontSize(8);
    const pillW = Math.min(pdf.getTextWidth(standing.label) + 14, cols[6].w * width - 8);
    fill(TONE_FILL[standing.tone]);
    pdf.roundedRect(colX[6] + 6, y + 4.5, pillW, 12.5, 6, 6, 'F');
    text(standing.label, colX[6] + 13, y + 13.5, 8, { bold: true, color: TONE_COLOR[standing.tone] });
    y += rowH;
  });
  stroke(LINE); pdf.setLineWidth(0.6); pdf.line(margin, y, right, y);
  y += 12;
  paragraph(
    'Lower quarter, typical and upper quarter are the counts that 25%, 50% and 75% of institutions are at or below. '
    + 'Fewer events is better: "Better than 68%" means 68% of other institutions recorded more events than yours.',
    8.5, MUTED,
  );

  // ── Position bars ──
  heading('Where your institution sits');
  const bar = (label: string, m: PeerMeasure) => {
    ensure(74);
    const standing = peerStanding(m.mine, m.percent_better, m.percent_worse);
    text(label, margin, y, 10, { bold: true });
    text(`Yours: ${num(m.mine)}  |  ${standing.label}`, right, y, 9.5, { align: 'right', color: TONE_COLOR[standing.tone], bold: true });
    y += 14;
    const h = 10;
    fill([170, 222, 188]); pdf.rect(margin, y, width * 0.25, h, 'F');
    fill([250, 226, 150]); pdf.rect(margin + width * 0.25, y, width * 0.5, h, 'F');
    fill([246, 180, 180]); pdf.rect(margin + width * 0.75, y, width * 0.25, h, 'F');
    const markerX = margin + (width * standing.position) / 100;
    fill(NAVY); pdf.triangle(markerX - 5, y - 7, markerX + 5, y - 7, markerX, y - 0.5, 'F');
    pdf.rect(markerX - 0.9, y - 1, 1.8, h + 2, 'F');
    y += h + 12;
    text('Fewest events', margin, y, 8, { color: MUTED });
    text(num(m.p25), margin + width * 0.25, y, 8, { color: MUTED, align: 'center' });
    text(`${num(m.median)} (typical)`, margin + width * 0.5, y, 8, { color: MUTED, align: 'center' });
    text(num(m.p75), margin + width * 0.75, y, 8, { color: MUTED, align: 'center' });
    text('Most events', right, y, 8, { color: MUTED, align: 'right' });
    y += 22;
  };
  bar('Total events', measures.total);
  bar('Unique events', measures.unique_events);

  // ── Risk level distribution ──
  if (data.risk_levels) {
    heading('Risk level across all institutions');
    const counts = data.risk_levels;
    const max = Math.max(1, ...RISK_LEVELS.map((l) => counts[l] ?? 0));
    const all = Math.max(1, data.org_count ?? 0);
    const labelW = 150; const valueW = 150; const trackW = width - labelW - valueW;
    ensure(RISK_LEVELS.length * 24 + 10);
    RISK_LEVELS.forEach((level) => {
      const count = counts[level] ?? 0;
      const mine = data.my_risk_level === level;
      if (mine) { fill(PANEL); pdf.roundedRect(margin - 6, y - 4, width + 12, 22, 4, 4, 'F'); }
      text(level, margin, y + 10, 10, { bold: true, color: RISK_COLOR[level] });
      text(RISK_RANGE[level], margin + 52, y + 10, 8, { color: MUTED });
      fill([232, 236, 241]); pdf.roundedRect(margin + labelW, y + 2, trackW, 10, 3, 3, 'F');
      if (count > 0) {
        fill(RISK_COLOR[level]);
        pdf.roundedRect(margin + labelW, y + 2, Math.max(4, (trackW * count) / max), 10, 3, 3, 'F');
      }
      text(
        `${count.toLocaleString('en-US')} (${Math.round((100 * count) / all)}%)${mine ? '  - includes yours' : ''}`,
        margin + labelW + trackW + 10, y + 10, 9, { bold: mine },
      );
      y += 24;
    });
    y += 2;
  }

  // ── Findings by area ──
  heading('Findings by area');
  AREA_NOTES.forEach(({ key, title, meaning }) => {
    const m = measures[key];
    if (!m) return;
    const standing = peerStanding(m.mine, m.percent_better, m.percent_worse);
    const meaningLines = wrap(meaning, width - 14, 9);
    const sentenceLines = wrap(measureSentence('Result', m), width - 14, 9.5);
    const blockH = 18 + sentenceLines.length * 13.5 + meaningLines.length * 12.8 + 10;
    ensure(blockH);
    fill(TONE_COLOR[standing.tone]); pdf.rect(margin, y - 9, 3, blockH - 8, 'F');
    text(title, margin + 14, y, 11, { bold: true });
    text(standing.label, right, y, 9, { bold: true, color: TONE_COLOR[standing.tone], align: 'right' });
    y += 16;
    text(sentenceLines, margin + 14, y, 9.5);
    y += sentenceLines.length * 13.5;
    text(meaningLines, margin + 14, y, 9, { color: MUTED });
    y += meaningLines.length * 12.8 + 12;
  });

  heading('Findings by urgency');
  paragraph('Urgency is assigned by Arctic Security to each observation and indicates how quickly it should be addressed.', 9.5, MUTED);
  y += 4;
  shown.filter(({ key }) => key.startsWith('urgency_')).forEach(({ key, label }) => {
    bullet(measureSentence(label, measures[key]), TONE_COLOR[standingOf(key).tone]);
  });

  // ── Suggested next steps ──
  heading('Suggested next steps');
  const steps: string[] = [];
  const high = measures.urgency_high?.mine ?? 0;
  const critical = measures.urgency_critical?.mine ?? 0;
  if (critical + high > 0) {
    steps.push(`Review the ${num(critical + high)} critical and high urgency observations first; these are the ones Arctic Security flags for prompt attention.`);
  }
  if ((measures.suspected_compromise?.mine ?? 0) > 0) {
    steps.push('Investigate every suspected compromise observation to confirm whether a host is infected or being misused.');
  }
  if ((measures.known_vulnerabilities?.mine ?? 0) > 0) {
    steps.push('Patch or reconfigure the services behind the known vulnerabilities observations, and confirm they no longer appear in the next period.');
  }
  if ((measures.public_exposure?.mine ?? 0) > 0) {
    steps.push('Check that each publicly exposed service is intentional, and close or restrict any that are not needed from the Internet.');
  }
  if (!steps.length) {
    steps.push('No events were recorded this period. Continue routine monitoring and review this comparison again next period.');
  }
  steps.push('This report shows counts only. Arctic Security\'s full service provides the detail behind each observation (hosts, sources and vulnerabilities); use the contact button on the Member Security page to ask about services and HESS member pricing.');
  steps.push('Arctic Security is an early warning service and does not remediate issues on campus. If you need remediation help, DeepSeas Security is the HESS recommended partner.');
  steps.forEach((s) => bullet(s));

  // ── Method and confidentiality ──
  heading('About this report');
  paragraph(
    `Figures come from the Arctic Security feed for ${period} and cover the ${(data.org_count ?? 0).toLocaleString('en-US')} institutions with observations in that period, including yours. `
    + 'Counts reflect only the security events Arctic Security can observe from outside your network; they are an early warning indicator, not a full security assessment, and larger or more Internet-facing campuses naturally tend to record more events.',
    9, MUTED,
  );
  y += 6;
  paragraph(
    'Confidentiality: other institutions appear only as combined, anonymous figures. No other institution\'s name or individual numbers are included, and your institution\'s figures are not shown to other members by name. '
    + 'This report is private and confidential for your institution only.',
    9, MUTED,
  );

  // ── Footer on every page ──
  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    pdf.setPage(page);
    stroke(LINE); pdf.setLineWidth(0.6); pdf.line(margin, pageHeight - 42, right, pageHeight - 42);
    text(`Confidential - prepared for ${org}`, margin, pageHeight - 28, 8, { color: MUTED });
    text(`HESS Consortium  |  ${period}  |  Page ${page} of ${pages}`, right, pageHeight - 28, 8, { color: MUTED, align: 'right' });
  }
}
