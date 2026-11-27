import React, { useState } from 'react';
import { MessageCircle, X, Send, FileText, PhoneCall } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { SiteSettings } from '../types/musa.ts';

interface WhatsAppWidgetProps {
  settings: SiteSettings | null;
  currentPageLabel: string;
  selectedUnitName?: string;
}

export function WhatsAppWidget({ settings, currentPageLabel, selectedUnitName }: WhatsAppWidgetProps) {
  const [open, setOpen] = useState(false);
  const rawNumber = (settings?.whatsappNumber || '').replace(/[^\d]/g, '');

  const buildWhatsAppLink = (intent: string) => {
    const contextPart = selectedUnitName
      ? `concernant l'hébergement « ${selectedUnitName} »`
      : `depuis la page « ${currentPageLabel} »`;
    const text = `Bonjour MUSA APPARTE, je vous contacte ${contextPart} pour : ${intent}.`;
    return `https://wa.me/${rawNumber}?text=${encodeURIComponent(text)}`;
  };

  if (!rawNumber) return null;

  return (
    <div className="fixed bottom-5 right-5 z-40 no-print">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            className="mb-3 w-80 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 shadow-xl"
          >
            <div className="flex items-start justify-between border-b border-stone-100 dark:border-zinc-800 pb-3">
              <div>
                <p className="font-semibold text-stone-900 dark:text-zinc-100">
                  Conciergerie WhatsApp
                </p>
                <p className="text-xs text-stone-500 dark:text-zinc-400">
                  {settings?.openingHours || 'Réception 24h/24'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fermer WhatsApp"
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 dark:hover:bg-zinc-800 hover:text-stone-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 space-y-2">
              <a
                href={buildWhatsAppLink('Demander des renseignements')}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2.5 rounded-xl border border-stone-200 dark:border-zinc-800 px-3 py-2.5 text-sm font-medium text-stone-800 dark:text-zinc-200 hover:bg-stone-50 dark:hover:bg-zinc-800 transition-colors"
              >
                <Send className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>Demander des renseignements</span>
              </a>
              <a
                href={buildWhatsAppLink('Demander un devis séjour / groupe')}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2.5 rounded-xl border border-stone-200 dark:border-zinc-800 px-3 py-2.5 text-sm font-medium text-stone-800 dark:text-zinc-200 hover:bg-stone-50 dark:hover:bg-zinc-800 transition-colors"
              >
                <FileText className="h-4 w-4 text-amber-600 shrink-0" />
                <span>Demander un devis personnalisé</span>
              </a>
              <a
                href={buildWhatsAppLink('Contacter directement la réception')}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
              >
                <PhoneCall className="h-4 w-4 shrink-0" />
                <span>Contacter la réception</span>
              </a>
            </div>
            <p className="mt-3 text-xs text-stone-500 dark:text-zinc-400">
              Ligne directe : {settings?.contactPhone}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Ouvrir le contact WhatsApp"
        className="flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-lg hover:bg-emerald-700 transition-transform active:scale-95"
      >
        <MessageCircle className="h-5 w-5" />
        <span className="hidden sm:inline whitespace-nowrap">WhatsApp Réception</span>
      </button>
    </div>
  );
}
