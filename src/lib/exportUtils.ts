import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import type { SiteSettings } from '../types/musa.ts';

const OFFICIAL_LOGO_FALLBACK = '/src/assets/images/musa_apparte_logo_1795730793467.jpg';

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

async function loadLogoDataUrl(logoUrl?: string | null): Promise<string | null> {
  const candidates = [logoUrl, OFFICIAL_LOGO_FALLBACK].filter(
    (v, idx, arr): v is string => Boolean(v && v.trim()) && arr.indexOf(v) === idx
  );

  for (const src of candidates) {
    try {
      const img = await loadImageElement(src);
      const canvas = document.createElement('canvas');
      const size = 256;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;

      ctx.fillStyle = '#09090b';
      ctx.fillRect(0, 0, size, size);

      const scale = Math.max(size / (img.naturalWidth || size), size / (img.naturalHeight || size));
      const drawW = (img.naturalWidth || size) * scale;
      const drawH = (img.naturalHeight || size) * scale;
      const dx = (size - drawW) / 2;
      const dy = (size - drawH) / 2;
      ctx.drawImage(img, dx, dy, drawW, drawH);

      return canvas.toDataURL('image/png');
    } catch {
      // try fallback logo
    }
  }
  return null;
}

export function exportToExcel(filename: string, sheetName: string, rows: Record<string, unknown>[]) {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, `${filename}.xlsx`);
}

export async function exportTableToPdf(
  title: string,
  subtitle: string,
  headers: string[],
  rows: (string | number)[][],
  filename: string,
  settings?: Partial<SiteSettings> | null
) {
  const doc = new jsPDF({ orientation: 'landscape' });
  const logoData = await loadLogoDataUrl(settings?.logoUrl);
  const companyName = settings?.companyName || 'MUSA APPARTE';

  const drawHeader = () => {
    if (logoData) {
      doc.addImage(logoData, 'PNG', 14, 10, 18, 18);
      doc.setDrawColor(184, 145, 70);
      doc.rect(14, 10, 18, 18);
    }

    const textX = logoData ? 36 : 14;
    doc.setFontSize(17);
    doc.setTextColor(184, 145, 70);
    doc.text(companyName, textX, 16);

    doc.setFontSize(12);
    doc.setTextColor(25, 25, 25);
    doc.text(title, textX, 23);

    doc.setFontSize(8.5);
    doc.setTextColor(100, 100, 100);
    doc.text(`${subtitle} — Édité le ${new Date().toLocaleString('fr-FR')}`, textX, 28.5);
  };

  drawHeader();

  let y = 38;
  const colWidth = Math.floor(268 / Math.max(1, headers.length));

  doc.setFillColor(24, 24, 27);
  doc.rect(14, y - 6, 268, 8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8.5);
  headers.forEach((h, i) => {
    doc.text(String(h).slice(0, 22), 16 + i * colWidth, y - 0.5);
  });

  y += 6;
  doc.setTextColor(30, 30, 30);
  rows.forEach((row, rIdx) => {
    if (y > 190) {
      doc.addPage();
      drawHeader();
      y = 38;
    }
    if (rIdx % 2 === 0) {
      doc.setFillColor(248, 248, 246);
      doc.rect(14, y - 5, 268, 7, 'F');
    }
    row.forEach((cell, i) => {
      doc.text(String(cell ?? '').slice(0, 24), 16 + i * colWidth, y);
    });
    y += 7;
  });

  doc.setFontSize(8);
  doc.setTextColor(120, 120, 120);
  doc.text(`Document officiel — ${companyName}`, 14, 202);

  doc.save(`${filename}.pdf`);
}

export async function exportInvoicePdf(
  invoice: {
    invoiceNumber: string;
    clientName: string;
    motif?: string | null;
    staysCount?: number | null;
    createdAt: string;
    subtotalUsd: string;
    discountUsd: string;
    taxUsd: string;
    totalUsd: string;
    paidUsd: string;
    exchangeRate: string;
    items: Array<{ label: string; qty: number; unitPriceUsd: number; totalUsd: number }>;
  },
  settings?: Partial<SiteSettings> | null
) {
  const doc = new jsPDF();
  const logoData = await loadLogoDataUrl(settings?.logoUrl);
  const companyName = settings?.companyName || 'MUSA APPARTE';
  const address = settings?.address || '14 Avenue des Ambassadeurs, Gombe';
  const email = settings?.contactEmail || 'conciergerie@musa-apparte.com';
  const phone = settings?.contactPhone || '+243 812 345 678';

  if (logoData) {
    doc.addImage(logoData, 'PNG', 18, 12, 20, 20);
    doc.setDrawColor(184, 145, 70);
    doc.rect(18, 12, 20, 20);
  }

  const headerX = logoData ? 43 : 18;
  doc.setFontSize(19);
  doc.setTextColor(184, 145, 70);
  doc.text(companyName, headerX, 19);

  doc.setFontSize(9);
  doc.setTextColor(90, 90, 90);
  doc.text('Hôtels, Résidences & Appartements Meublés de Prestige', headerX, 25);
  doc.text(`${address} · ${email}`, headerX, 30);
  doc.text(phone, headerX, 34.5);

  doc.setDrawColor(210, 210, 205);
  doc.line(18, 39, 192, 39);

  doc.setFontSize(13);
  doc.setTextColor(20, 20, 20);
  doc.text(`FACTURE N° ${invoice.invoiceNumber}`, 18, 49);
  doc.setFontSize(10);
  doc.text(`Client : ${invoice.clientName}`, 18, 57);
  doc.text(`Date : ${new Date(invoice.createdAt).toLocaleDateString('fr-FR')}`, 140, 57);
  if (invoice.motif) {
    doc.text(`Motif : ${invoice.motif}`, 18, 63);
  }
  if (invoice.staysCount) {
    doc.text(`Séjour(s) : ${invoice.staysCount}`, 140, 63);
  }

  let y = invoice.motif || invoice.staysCount ? 75 : 71;
  doc.setFillColor(24, 24, 27);
  doc.rect(18, y - 6, 174, 8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.text('Désignation', 21, y);
  doc.text('Qté', 120, y);
  doc.text('P.U (USD)', 140, y);
  doc.text('Total (USD)', 166, y);

  y += 8;
  doc.setTextColor(30, 30, 30);
  invoice.items.forEach((it) => {
    doc.text(it.label.slice(0, 48), 21, y);
    doc.text(String(it.qty), 122, y);
    doc.text(`$${Number(it.unitPriceUsd).toFixed(2)}`, 140, y);
    doc.text(`$${Number(it.totalUsd).toFixed(2)}`, 166, y);
    y += 7;
  });

  y += 6;
  doc.line(115, y, 192, y);
  y += 7;
  doc.text(`Sous-total : $${Number(invoice.subtotalUsd).toFixed(2)}`, 125, y);
  y += 6;
  doc.text(`Remise : -$${Number(invoice.discountUsd).toFixed(2)}`, 125, y);
  y += 6;
  doc.text(`Taxes : $${Number(invoice.taxUsd).toFixed(2)}`, 125, y);
  y += 8;
  doc.setFontSize(12);
  doc.text(`TOTAL : $${Number(invoice.totalUsd).toFixed(2)}`, 125, y);
  y += 7;
  const totalCdf = Number(invoice.totalUsd) * Number(invoice.exchangeRate || 2850);
  doc.setFontSize(9.5);
  doc.setTextColor(90, 90, 90);
  doc.text(`Équivalent CDF : ${Math.round(totalCdf).toLocaleString('fr-FR')} CDF`, 125, y);
  y += 6;
  doc.text(`Montant réglé : $${Number(invoice.paidUsd).toFixed(2)}`, 125, y);

  doc.setFontSize(8.5);
  doc.setTextColor(120, 120, 120);
  doc.text(`Document officiel ${companyName} — Merci pour votre confiance.`, 18, 282);

  doc.save(`${invoice.invoiceNumber}.pdf`);
}
