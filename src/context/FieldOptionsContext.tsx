import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext.tsx';
import type { CustomFieldOption } from '../types/musa.ts';

export interface ComboOption {
  value: string;
  label: string;
  sublabel?: string;
}

interface FieldOptionsContextValue {
  customOptions: CustomFieldOption[];
  refreshOptions: () => Promise<void>;
  getMergedOptions: (fieldKey: string | undefined, defaults: ComboOption[]) => ComboOption[];
  saveCustomOption: (fieldKey: string, label: string, explicitValue?: string) => Promise<ComboOption>;
}

const FieldOptionsContext = createContext<FieldOptionsContextValue | null>(null);

export function FieldOptionsProvider({ children }: { children: React.ReactNode }) {
  const { apiFetch, firebaseUser } = useAuth();
  const [customOptions, setCustomOptions] = useState<CustomFieldOption[]>([]);

  const refreshOptions = useCallback(async () => {
    try {
      const res = await fetch('/api/public/options');
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.options)) {
        setCustomOptions(data.options);
      }
    } catch {
      // ignore transient network errors on initial load
    }
  }, []);

  useEffect(() => {
    void refreshOptions();
  }, [refreshOptions]);

  const getMergedOptions = useCallback(
    (fieldKey: string | undefined, defaults: ComboOption[]): ComboOption[] => {
      if (!fieldKey) return defaults;
      const persisted = customOptions.filter((opt) => opt.fieldKey === fieldKey);
      const merged = [...defaults];
      const seenValues = new Set(defaults.map((d) => d.value.toLowerCase()));
      const seenLabels = new Set(defaults.map((d) => d.label.toLowerCase()));
      for (const opt of persisted) {
        if (!seenValues.has(opt.value.toLowerCase()) && !seenLabels.has(opt.label.toLowerCase())) {
          merged.push({ value: opt.value, label: opt.label });
          seenValues.add(opt.value.toLowerCase());
          seenLabels.add(opt.label.toLowerCase());
        }
      }
      return merged;
    },
    [customOptions]
  );

  const saveCustomOption = useCallback(
    async (fieldKey: string, label: string, explicitValue?: string): Promise<ComboOption> => {
      const cleanLabel = label.trim();
      const cleanValue = (explicitValue || cleanLabel).trim();
      if (!cleanLabel) {
        throw new Error('Libellé invalide.');
      }

      if (!firebaseUser) {
        // Fallback local si appelé hors session admin (ex. filtre lecture seule)
        return { value: cleanValue, label: cleanLabel };
      }

      const data = await apiFetch<{ option: CustomFieldOption }>('/api/admin/options', {
        method: 'POST',
        body: JSON.stringify({ fieldKey, label: cleanLabel, value: cleanValue }),
      });

      const saved = data.option;
      setCustomOptions((prev) => {
        const exists = prev.some(
          (o) =>
            o.fieldKey === saved.fieldKey &&
            (o.id === saved.id || o.value.toLowerCase() === saved.value.toLowerCase())
        );
        return exists ? prev : [...prev, saved];
      });

      return { value: saved.value, label: saved.label };
    },
    [apiFetch, firebaseUser]
  );

  return (
    <FieldOptionsContext.Provider
      value={{
        customOptions,
        refreshOptions,
        getMergedOptions,
        saveCustomOption,
      }}
    >
      {children}
    </FieldOptionsContext.Provider>
  );
}

export function useFieldOptions() {
  const ctx = useContext(FieldOptionsContext);
  if (!ctx) throw new Error('useFieldOptions must be used inside FieldOptionsProvider');
  return ctx;
}
