import React from 'react';
import { ArrowLeft, Download, Printer, X } from 'lucide-react';
import { exportInvoicePdf, exportTableToPdf } from '../lib/exportUtils.ts';
import type { SiteSettings } from '../types/musa.ts';

const OFFICIAL_LOGO_FALLBACK = '/src/assets/images/musa_apparte_logo_1795730793467.jpg';

export interface PrintableInvoiceData {
  invoiceNumber: string;
  clientName: string;
  motif?: string | null;
  staysCount?: number | null;
  notes?: string | null;
  createdAt: string;
  subtotalUsd: string;
  discountUsd: string;
  taxUsd: string;
  totalUsd: string;
  paidUsd: string;
  exchangeRate: string;
  status?: string;
  items: Array<{ label: string; qty: number; unitPriceUsd: number; totalUsd: number }>;
}

export interface PrintableReportData {
  title: string;
  subtitle: string;
  headers: string[];
  rows: (string | number)[][];
  filename: string;
}

export function triggerInvoicePrint() {
  document.body.classList.add('printing-invoice');
  const cleanup = () => {
    document.body.classList.remove('printing-invoice');
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  window.print();
  setTimeout(cleanup, 1200);
}

export function triggerReportPrint() {
  document.body.classList.add('printing-report');
  const cleanup = () => {
    document.body.classList.remove('printing-report');
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  window.print();
  setTimeout(cleanup, 1200);
}

export function PrintableInvoiceSheet({
  invoice,
  settings,
}: {
  invoice: PrintableInvoiceData;
  settings?: SiteSettings | null;
}) {
  const rate = Number(invoice.exchangeRate || settings?.exchangeRateCdf || 2850);
  const totalUsd = Number(invoice.totalUsd || 0);
  const paidUsd = Number(invoice.paidUsd || 0);
  const remainingUsd = Math.max(0, totalUsd - paidUsd);
  const totalCdf = Math.round(totalUsd * rate);
  const logoSrc = settings?.logoUrl || OFFICIAL_LOGO_FALLBACK;
  const companyName = settings?.companyName || 'MUSA APPARTE';

  const statusLabel =
    invoice.status === 'payee'
      ? 'Payée'
      : invoice.status === 'remboursee'
      ? 'Remboursée'
      : paidUsd > 0
      ? 'Acompte versé'
      : 'À régler';

  return (
    <div
      id="musa-invoice-print-sheet"
      className="rounded-xl border border-stone-200 dark:border-zinc-700 bg-white text-stone-900 p-6 sm:p-8 space-y-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-200 pb-5">
        <div className="flex items-start gap-4">
          <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-xl overflow-hidden border border-amber-600/40 bg-zinc-950 shrink-0 shadow-sm">
            <img
              src={logoSrc}
              alt={`Logo officiel ${companyName}`}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
          <div>
            <p className="font-display text-2xl font-bold tracking-wide text-amber-700">
              {companyName}
            </p>
            <p className="text-xs text-stone-600 mt-0.5">
              Hôtels, Résidences & Appartements Meublés de Prestige
            </p>
            <p className="text-xs text-stone-500 mt-0.5">
              {settings?.address || '14 Avenue des Ambassadeurs, Gombe, Kinshasa'}
            </p>
            <p className="text-xs text-stone-500">
              {settings?.contactPhone || '+243 812 345 678'} ·{' '}
              {settings?.contactEmail || 'conciergerie@musa-apparte.com'}
            </p>
          </div>
        </div>

        <div className="text-left sm:text-right">
          <p className="text-xs uppercase tracking-wider text-stone-500">Facture Officielle</p>
          <p className="font-mono-num text-lg font-bold text-stone-900 mt-0.5">{invoice.invoiceNumber}</p>
          <p className="text-xs text-stone-600 mt-1">
            Date : {new Date(invoice.createdAt).toLocaleDateString('fr-FR')}
          </p>
          <p className="text-xs font-semibold text-amber-700 mt-0.5">Statut : {statusLabel}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 text-sm bg-stone-50 rounded-lg p-4 border border-stone-200">
        <div className="space-y-0.5">
          <p className="text-xs text-stone-500">Facturé à</p>
          <p className="font-semibold text-stone-900">{invoice.clientName}</p>
          {invoice.motif && (
            <p className="text-xs text-stone-700">
              Motif : <span className="font-medium">{invoice.motif}</span>
            </p>
          )}
          {invoice.staysCount ? (
            <p className="text-xs text-stone-600">
              Nombre de séjours : <span className="font-mono-num font-semibold">{invoice.staysCount}</span>
            </p>
          ) : null}
        </div>
        <div className="text-left sm:text-right">
          <p className="text-xs text-stone-500">Taux appliqué</p>
          <p className="font-mono-num text-xs font-medium text-stone-700">
            1 USD = {rate.toLocaleString('fr-FR')} CDF
          </p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm border-collapse">
          <thead>
            <tr className="border-b-2 border-stone-900 text-stone-700">
              <th className="py-2.5 pr-3 font-semibold">Désignation</th>
              <th className="py-2.5 px-3 font-semibold text-right">Qté</th>
              <th className="py-2.5 px-3 font-semibold text-right">P.U. (USD)</th>
              <th className="py-2.5 pl-3 font-semibold text-right">Total (USD)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200">
            {invoice.items.map((item, idx) => (
              <tr key={`${item.label}-${idx}`}>
                <td className="py-2.5 pr-3 text-stone-900">{item.label}</td>
                <td className="py-2.5 px-3 text-right font-mono-num">{item.qty}</td>
                <td className="py-2.5 px-3 text-right font-mono-num">${Number(item.unitPriceUsd).toFixed(2)}</td>
                <td className="py-2.5 pl-3 text-right font-mono-num font-medium">
                  ${Number(item.totalUsd).toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex justify-end border-t border-stone-200 pt-4">
        <div className="w-full max-w-xs space-y-1.5 text-xs sm:text-sm">
          <div className="flex justify-between text-stone-600">
            <span>Sous-total HT</span>
            <span className="font-mono-num">${Number(invoice.subtotalUsd).toFixed(2)}</span>
          </div>
          {Number(invoice.discountUsd) > 0 && (
            <div className="flex justify-between text-emerald-700">
              <span>Remise appliquée</span>
              <span className="font-mono-num">-${Number(invoice.discountUsd).toFixed(2)}</span>
            </div>
          )}
          <div className="flex justify-between text-stone-600">
            <span>Taxes</span>
            <span className="font-mono-num">${Number(invoice.taxUsd).toFixed(2)}</span>
          </div>
          <div className="flex justify-between border-t border-stone-300 pt-2 font-bold text-base text-stone-900">
            <span>Total TTC</span>
            <span className="font-mono-num text-amber-700">${totalUsd.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-xs text-stone-500">
            <span>Équivalent CDF</span>
            <span className="font-mono-num">{totalCdf.toLocaleString('fr-FR')} CDF</span>
          </div>
          <div className="flex justify-between text-xs text-emerald-700 pt-1">
            <span>Montant déjà réglé</span>
            <span className="font-mono-num font-semibold">${paidUsd.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-xs text-stone-800">
            <span>Reste à payer</span>
            <span className="font-mono-num font-semibold">${remainingUsd.toFixed(2)}</span>
          </div>
        </div>
      </div>

      <div className="border-t border-stone-200 pt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500">
        <span>Document officiel émis par {companyName}</span>
        <span>Merci pour votre confiance</span>
      </div>
    </div>
  );
}

export function InvoicePreviewModal({
  invoice,
  settings,
  onClose,
}: {
  invoice: PrintableInvoiceData;
  settings?: SiteSettings | null;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-3xl rounded-2xl border border-stone-200 dark:border-zinc-800 bg-stone-100 dark:bg-zinc-900 p-4 sm:p-6 space-y-4 my-8 max-h-[92vh] overflow-y-auto">
        <div className="no-print flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-stone-200 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-1.5 text-xs font-medium text-stone-700 dark:text-zinc-200 hover:bg-stone-50 dark:hover:bg-zinc-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Retour</span>
            </button>
            <h3 className="font-display text-xl font-semibold text-stone-900 dark:text-zinc-100">
              Aperçu Facture {invoice.invoiceNumber}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => triggerInvoicePrint()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white px-4 py-2 text-xs font-semibold"
            >
              <Printer className="h-4 w-4" />
              <span>Imprimer la facture</span>
            </button>
            <button
              type="button"
              onClick={() => void exportInvoicePdf(invoice, settings)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3.5 py-2 text-xs font-medium text-stone-800 dark:text-zinc-200 hover:bg-stone-50 dark:hover:bg-zinc-800"
            >
              <Download className="h-4 w-4" />
              <span>Télécharger PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer l’aperçu facture"
              className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-200 dark:hover:bg-zinc-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <PrintableInvoiceSheet invoice={invoice} settings={settings} />
      </div>
    </div>
  );
}

export function ReportPrintPreviewModal({
  report,
  settings,
  onClose,
}: {
  report: PrintableReportData;
  settings?: SiteSettings | null;
  onClose: () => void;
}) {
  const logoSrc = settings?.logoUrl || OFFICIAL_LOGO_FALLBACK;
  const companyName = settings?.companyName || 'MUSA APPARTE';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-4xl rounded-2xl border border-stone-200 dark:border-zinc-800 bg-stone-100 dark:bg-zinc-900 p-4 sm:p-6 space-y-4 my-8 max-h-[92vh] overflow-y-auto">
        <div className="no-print flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-stone-200 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-1.5 text-xs font-medium text-stone-700 dark:text-zinc-200 hover:bg-stone-50 dark:hover:bg-zinc-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Retour</span>
            </button>
            <h3 className="font-display text-xl font-semibold text-stone-900 dark:text-zinc-100">
              Aperçu d’impression — {report.title}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => triggerReportPrint()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white px-4 py-2 text-xs font-semibold"
            >
              <Printer className="h-4 w-4" />
              <span>Imprimer</span>
            </button>
            <button
              type="button"
              onClick={() =>
                void exportTableToPdf(
                  report.title,
                  report.subtitle,
                  report.headers,
                  report.rows,
                  report.filename,
                  settings
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3.5 py-2 text-xs font-medium text-stone-800 dark:text-zinc-200 hover:bg-stone-50 dark:hover:bg-zinc-800"
            >
              <Download className="h-4 w-4" />
              <span>Télécharger PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer l’aperçu rapport"
              className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-200 dark:hover:bg-zinc-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div
          id="musa-report-print-sheet"
          className="rounded-xl border border-stone-200 bg-white text-stone-900 p-6 sm:p-8 space-y-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-200 pb-4">
            <div className="flex items-start gap-4">
              <div className="h-16 w-16 rounded-xl overflow-hidden border border-amber-600/40 bg-zinc-950 shrink-0 shadow-sm">
                <img
                  src={logoSrc}
                  alt={`Logo officiel ${companyName}`}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
              <div>
                <p className="font-display text-2xl font-bold tracking-wide text-amber-700">
                  {companyName}
                </p>
                <p className="text-sm font-semibold text-stone-900 mt-0.5">{report.title}</p>
                <p className="text-xs text-stone-500 mt-0.5">{report.subtitle}</p>
              </div>
            </div>
            <div className="text-left sm:text-right text-xs text-stone-600">
              <p className="uppercase tracking-wider text-stone-500">Document Officiel</p>
              <p className="font-mono-num font-medium mt-0.5">
                Édité le {new Date().toLocaleString('fr-FR')}
              </p>
              <p className="mt-0.5">{report.rows.length} ligne(s)</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b-2 border-stone-900 bg-stone-50 text-stone-700">
                  {report.headers.map((h) => (
                    <th key={h} className="px-3 py-2.5 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {report.rows.map((row, idx) => (
                  <tr key={idx}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="px-3 py-2 text-stone-800">
                        {String(cell ?? '')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="border-t border-stone-200 pt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500">
            <span>
              {companyName} — {settings?.address || '14 Avenue des Ambassadeurs, Gombe'}
            </span>
            <span>{settings?.contactEmail || 'conciergerie@musa-apparte.com'}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
