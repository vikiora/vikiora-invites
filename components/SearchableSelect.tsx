'use client';
import { useEffect, useId, useMemo, useRef, useState } from 'react';

export type SelectOption = {
  value: string;
  label: string;
  sublabel?: string;
  icon?: string;
  group?: string;
  keywords?: string;
};

type Props = {
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  searchPlaceholder?: string;
  emptyText?: string;
  compact?: boolean;
  testId?: string;
};

export default function SearchableSelect({
  label,
  value,
  options,
  onChange,
  searchPlaceholder = 'Search…',
  emptyText = 'No matches found',
  compact = false,
  testId,
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [pulse, setPulse] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const labelId = useId();

  const selected = useMemo(() => options.find((o) => o.value === value) ?? options[0], [options, value]);

  // Subtle animation when value changes dynamically (e.g. country change updates language)
  useEffect(() => {
    setPulse(true);
    const t = setTimeout(() => setPulse(false), 320);
    return () => clearTimeout(t);
  }, [value]);

  // Close on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      setQuery('');
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.sublabel && o.sublabel.toLowerCase().includes(q)) ||
        o.value.toLowerCase().includes(q) ||
        (o.keywords && o.keywords.toLowerCase().includes(q)),
    );
  }, [options, query]);

  const grouped = useMemo(() => {
    const groups: Array<{ title: string; items: SelectOption[] }> = [];
    const byName = new Map<string, SelectOption[]>();
    for (const item of filtered) {
      const key = item.group ?? '';
      let list = byName.get(key);
      if (!list) {
        list = [];
        byName.set(key, list);
        groups.push({ title: key, items: list });
      }
      list.push(item);
    }
    return groups;
  }, [filtered]);

  return (
    <div className={`vk-ss ${compact ? 'vk-ss-compact' : ''} ${open ? 'is-open' : ''}`} ref={rootRef} data-testid={testId}>
      <span id={labelId} className="vk-ss-label">
        {label}
      </span>
      <button
        type="button"
        className={`vk-ss-trigger ${pulse ? 'vk-ss-pulse' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={labelId}
        aria-controls={listId}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="vk-ss-value">
          {selected?.icon && (
            <span className="vk-ss-icon" aria-hidden="true">
              {selected.icon}
            </span>
          )}
          <span className="vk-ss-text">
            <strong>{selected?.label ?? value}</strong>
            {selected?.sublabel && <span className="vk-ss-sub">{selected.sublabel}</span>}
          </span>
        </span>
        <span className="vk-ss-caret" aria-hidden="true">
          ▾
        </span>
      </button>

      {open && (
        <div className="vk-ss-popover" role="dialog" aria-label={label}>
          <div className="vk-ss-search-wrap">
            <input
              ref={inputRef}
              type="search"
              className="vk-ss-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
            />
          </div>
          <div className="vk-ss-list" id={listId} role="listbox" aria-labelledby={labelId}>
            {filtered.length === 0 ? (
              <div className="vk-ss-empty">{emptyText}</div>
            ) : (
              grouped.map((g) => (
                <div key={g.title || '_default'} className="vk-ss-group">
                  {g.title && <div className="vk-ss-group-title">{g.title}</div>}
                  {g.items.map((opt) => {
                    const isSelected = opt.value === value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        className={`vk-ss-option ${isSelected ? 'is-selected' : ''}`}
                        onClick={() => {
                          onChange(opt.value);
                          setOpen(false);
                        }}
                      >
                        <span className="vk-ss-opt-left">
                          {opt.icon && (
                            <span className="vk-ss-icon" aria-hidden="true">
                              {opt.icon}
                            </span>
                          )}
                          <span>
                            <span className="vk-ss-opt-label">{opt.label}</span>
                            {opt.sublabel && <span className="vk-ss-opt-sub">{opt.sublabel}</span>}
                          </span>
                        </span>
                        {isSelected && (
                          <span className="vk-ss-check" aria-hidden="true">
                            ✓
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
