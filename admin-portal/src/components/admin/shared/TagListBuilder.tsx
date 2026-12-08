'use client';

import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react';
import { useState, type KeyboardEvent } from 'react';

interface TagListBuilderProps {
  label: string;
  items: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  helperText?: string;
}

export function TagListBuilder({
  label,
  items,
  onChange,
  placeholder = 'Type an item and press Enter...',
  helperText,
}: TagListBuilderProps) {
  const [draft, setDraft] = useState('');

  const addItem = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    if (items.some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
      setDraft('');
      return;
    }
    onChange([...items, trimmed]);
    setDraft('');
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addItem();
    }
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    onChange(copy);
  };

  const updateItem = (index: number, nextValue: string) => {
    const copy = [...items];
    copy[index] = nextValue;
    onChange(copy);
  };

  const removeItem = (index: number) => {
    onChange(items.filter((_, idx) => idx !== index));
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold text-slate-300">{label}</label>
        <span className="text-[11px] text-slate-500">
          {items.length} item{items.length === 1 ? '' : 's'}
        </span>
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
        />
        <button
          type="button"
          onClick={addItem}
          className="inline-flex items-center gap-1 rounded-xl bg-sky-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-sky-500"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </div>

      {helperText ? (
        <p className="text-[11px] text-slate-500">{helperText}</p>
      ) : null}

      {items.length > 0 ? (
        <ul className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/60 p-2.5">
          {items.map((item, idx) => (
            <li key={`${idx}-${item.slice(0, 12)}`} className="flex items-center gap-1.5">
              <span className="w-5 text-center text-[11px] font-semibold text-slate-500">
                {idx + 1}.
              </span>
              <input
                type="text"
                value={item}
                onChange={(e) => updateItem(idx, e.target.value)}
                className="flex-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
              />
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => moveItem(idx, -1)}
                aria-label="Move up"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={idx === items.length - 1}
                onClick={() => moveItem(idx, 1)}
                aria-label="Move down"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => removeItem(idx)}
                aria-label="Remove item"
                className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/15"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
