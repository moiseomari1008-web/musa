import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Loader2, Plus } from 'lucide-react';
import { useFieldOptions, type ComboOption } from '../context/FieldOptionsContext.tsx';

export type { ComboOption };

interface ComboSelectProps {
  value: string;
  onChange: (value: string, option?: ComboOption) => void;
  options: ComboOption[];
  fieldKey?: string;
  onCreateOption?: (typedLabel: string) => Promise<string | ComboOption | void> | string | ComboOption | void;
  allowCreate?: boolean;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  size?: 'sm' | 'md';
  variant?: 'default' | 'dark-glass';
}

export function ComboSelect({
  value,
  onChange,
  options,
  fieldKey,
  onCreateOption,
  allowCreate = true,
  placeholder = 'Sélectionner ou saisir...',
  ariaLabel,
  disabled = false,
  required = false,
  className = '',
  size = 'md',
  variant = 'default',
}: ComboSelectProps) {
  const { getMergedOptions, saveCustomOption } = useFieldOptions();
  const mergedOptions = useMemo(() => getMergedOptions(fieldKey, options), [getMergedOptions, fieldKey, options]);

  const selectedOption = useMemo(
    () => mergedOptions.find((o) => o.value === value) || null,
    [mergedOptions, value]
  );

  const [open, setOpen] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [query, setQuery] = useState(selectedOption ? selectedOption.label : value || '');
  const [saving, setSaving] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isTyping) {
      setQuery(selectedOption ? selectedOption.label : value || '');
    }
  }, [value, selectedOption, isTyping]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setIsTyping(false);
        setQuery(selectedOption ? selectedOption.label : value || '');
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [selectedOption, value]);

  const filteredOptions = useMemo(() => {
    if (!isTyping) return mergedOptions;
    const q = query.trim().toLowerCase();
    if (!q) return mergedOptions;
    return mergedOptions.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        o.value.toLowerCase().includes(q) ||
        (o.sublabel && o.sublabel.toLowerCase().includes(q))
    );
  }, [mergedOptions, isTyping, query]);

  const trimmedQuery = query.trim();
  const exactMatch = useMemo(
    () =>
      mergedOptions.find(
        (o) =>
          o.label.toLowerCase() === trimmedQuery.toLowerCase() ||
          o.value.toLowerCase() === trimmedQuery.toLowerCase()
      ) || null,
    [mergedOptions, trimmedQuery]
  );

  const canShowCreate = Boolean(allowCreate && trimmedQuery.length > 0 && !exactMatch);

  const handleSelectOption = (opt: ComboOption) => {
    setIsTyping(false);
    setQuery(opt.label);
    setOpen(false);
    onChange(opt.value, opt);
  };

  const handleCreateAndSelect = async () => {
    if (!trimmedQuery || saving) return;
    setSaving(true);
    try {
      if (onCreateOption) {
        const result = await onCreateOption(trimmedQuery);
        if (typeof result === 'string') {
          setIsTyping(false);
          setQuery(trimmedQuery);
          setOpen(false);
          onChange(result, { value: result, label: trimmedQuery });
        } else if (result && typeof result === 'object') {
          setIsTyping(false);
          setQuery(result.label);
          setOpen(false);
          onChange(result.value, result);
        } else {
          setIsTyping(false);
          setOpen(false);
        }
      } else if (fieldKey) {
        const created = await saveCustomOption(fieldKey, trimmedQuery);
        setIsTyping(false);
        setQuery(created.label);
        setOpen(false);
        onChange(created.value, created);
      } else {
        setIsTyping(false);
        setQuery(trimmedQuery);
        setOpen(false);
        onChange(trimmedQuery, { value: trimmedQuery, label: trimmedQuery });
      }
    } finally {
      setSaving(false);
    }
  };

  const paddingClass =
    size === 'sm' ? 'px-2.5 py-1.5 pr-8 text-xs rounded-lg' : 'px-3 py-2 pr-9 text-sm rounded-lg';

  const inputThemeClass =
    variant === 'dark-glass'
      ? 'bg-zinc-900/90 border border-zinc-700 text-white placeholder:text-zinc-400 focus:border-amber-500'
      : 'border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-stone-900 dark:text-zinc-100 placeholder:text-stone-400 dark:placeholder:text-zinc-500 focus:border-amber-600 dark:focus:border-amber-500';

  const menuThemeClass =
    variant === 'dark-glass'
      ? 'bg-zinc-950 border-zinc-700 text-zinc-100'
      : 'bg-white dark:bg-zinc-900 border-stone-200 dark:border-zinc-700 text-stone-900 dark:text-zinc-100';

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="relative flex items-center">
        <input
          ref={inputRef}
          type="text"
          value={query}
          disabled={disabled}
          required={required}
          aria-label={ariaLabel || placeholder}
          placeholder={placeholder}
          onFocus={() => {
            if (!disabled) {
              setIsTyping(false);
              setOpen(true);
            }
          }}
          onClick={() => {
            if (!disabled) {
              setIsTyping(false);
              setOpen(true);
            }
          }}
          onChange={(e) => {
            setIsTyping(true);
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false);
              setIsTyping(false);
              setQuery(selectedOption ? selectedOption.label : value || '');
            } else if (e.key === 'Enter' && open) {
              if (exactMatch) {
                e.preventDefault();
                handleSelectOption(exactMatch);
              } else if (canShowCreate) {
                e.preventDefault();
                void handleCreateAndSelect();
              } else if (filteredOptions.length === 1) {
                e.preventDefault();
                handleSelectOption(filteredOptions[0]);
              }
            }
          }}
          className={`w-full outline-none transition ${paddingClass} ${inputThemeClass} ${
            disabled ? 'opacity-60 cursor-not-allowed' : ''
          }`}
        />
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          aria-label="Afficher la liste des options"
          onClick={() => {
            if (disabled) return;
            setIsTyping(false);
            setOpen((prev) => !prev);
            inputRef.current?.focus();
          }}
          className="absolute right-2 inset-y-0 flex items-center text-stone-400 hover:text-amber-600 dark:text-zinc-400 dark:hover:text-amber-400"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <ChevronDown className="h-4 w-4" />}
        </button>
      </div>

      {open && !disabled && (
        <div
          className={`absolute left-0 right-0 z-50 mt-1 max-h-60 overflow-y-auto rounded-xl border shadow-xl py-1 ${menuThemeClass}`}
        >
          {filteredOptions.length === 0 && !canShowCreate && (
            <div className="px-3 py-2 text-xs text-stone-500 dark:text-zinc-400">
              Aucune option correspondante.
            </div>
          )}

          {filteredOptions.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={`${opt.value}-${opt.label}`}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleSelectOption(opt);
                }}
                className={`w-full text-left px-3 py-2 text-xs sm:text-sm flex items-center justify-between gap-2 transition ${
                  isSelected
                    ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300 font-semibold'
                    : variant === 'dark-glass'
                    ? 'hover:bg-zinc-800 text-zinc-100'
                    : 'hover:bg-stone-100 dark:hover:bg-zinc-800'
                }`}
              >
                <div className="min-w-0">
                  <div className="truncate">{opt.label}</div>
                  {opt.sublabel && (
                    <div className="text-[11px] text-stone-500 dark:text-zinc-400 truncate">
                      {opt.sublabel}
                    </div>
                  )}
                </div>
                {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-amber-600" />}
              </button>
            );
          })}

          {canShowCreate && (
            <button
              type="button"
              disabled={saving}
              onMouseDown={(e) => {
                e.preventDefault();
                void handleCreateAndSelect();
              }}
              className="w-full text-left px-3 py-2.5 text-xs sm:text-sm border-t border-stone-200 dark:border-zinc-700 bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/40 font-medium flex items-center gap-2"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" /> : <Plus className="h-3.5 w-3.5 shrink-0" />}
              <span className="truncate">
                Ajouter « {trimmedQuery} » à la liste
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
