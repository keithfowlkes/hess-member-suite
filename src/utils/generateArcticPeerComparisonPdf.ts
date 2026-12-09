import jsPDF from 'jspdf';
import liberationSansRegularUrl from '@/assets/fonts/LiberationSans-Regular.ttf?url';
import liberationSansBoldUrl from '@/assets/fonts/LiberationSans-Bold.ttf?url';
import hessLogo from '@/assets/hess-logo.png';
import type { ArcticPeerComparison } from '@/hooks/useArcticPeerComparison';
import { drawArcticPeerComparisonPdf, peerReportFileName, type PeerReportOptions } from '@/utils/arcticPeerComparisonPdf';

const FONT_FAMILY = 'LiberationSans';

interface ReportAssets {
  fonts: { regular: string; bold: string } | null;
  logo: PeerReportOptions['logo'];
}

let assetsPromise: Promise<ReportAssets> | null = null;

async function fetchBase64(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Unable to load ${url}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

async function loadLogo(): Promise<PeerReportOptions['logo']> {
  try {
    const image = new Image();
    image.src = hessLogo;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    canvas.getContext('2d')!.drawImage(image, 0, 0);
    return { dataUrl: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height, format: 'PNG' };
  } catch {
    return null;
  }
}

/** Load fonts and logo ahead of the click so the download starts immediately. */
export function preloadArcticPeerReportAssets(): Promise<ReportAssets> {
  if (!assetsPromise) {
    assetsPromise = Promise.all([
      Promise.all([fetchBase64(liberationSansRegularUrl), fetchBase64(liberationSansBoldUrl)])
        .then(([regular, bold]) => ({ regular, bold }))
        .catch(() => null),
      loadLogo(),
    ]).then(([fonts, logo]) => ({ fonts, logo }));
  }
  return assetsPromise;
}

export async function downloadArcticPeerComparisonPdf(data: ArcticPeerComparison) {
  const assets = await preloadArcticPeerReportAssets();
  const pdf = new jsPDF({ orientation: 'p', unit: 'pt', format: 'letter' });
  let fontFamily = 'helvetica';
  if (assets.fonts) {
    pdf.addFileToVFS('LiberationSans-Regular.ttf', assets.fonts.regular);
    pdf.addFont('LiberationSans-Regular.ttf', FONT_FAMILY, 'normal');
    pdf.addFileToVFS('LiberationSans-Bold.ttf', assets.fonts.bold);
    pdf.addFont('LiberationSans-Bold.ttf', FONT_FAMILY, 'bold');
    fontFamily = FONT_FAMILY;
  }
  drawArcticPeerComparisonPdf(pdf, data, { fontFamily, logo: assets.logo });
  pdf.save(peerReportFileName(data));
}
