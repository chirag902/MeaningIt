'use client';

import * as React from 'react';
import { ChevronDown } from 'lucide-react';
import { languages, type Language } from '@/lib/languages';

const RECENT_KEY = 'meaningit:recent';

/** The language's own name, from the browser, when the list has none. */
function nativeName({ code, name, nativeName: own }: Language) {
  if (own || code === 'auto') return own ?? '';
  try {
    const n = new Intl.DisplayNames([code], { type: 'language' }).of(code.split('-')[0]!);
    return n && !name.startsWith(n) ? n : '';
  } catch {
    return '';
  }
}

export function LanguageSelect(props: {
  label: string;
  value: string;
  onChange: (code: string) => void;
  allowAuto?: boolean;
  remember: boolean;
}) {
  const ref = React.useRef<HTMLDialogElement>(null);
  const [query, setQuery] = React.useState('');
  const [recent, setRecent] = React.useState<string[]>([]);
  const [isOpen, setIsOpen] = React.useState(false);

  const open = () => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
      setRecent(Array.isArray(saved) ? saved.map(String) : []);
    } catch {
      setRecent([]);
    }
    setQuery('');
    setIsOpen(true);
    ref.current?.showModal();
  };

  const pick = (code: string) => {
    props.onChange(code);
    ref.current?.close();
    if (!props.remember || code === 'auto') return;
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify([code, ...recent.filter((c) => c !== code)].slice(0, 4)));
    } catch {
      // Storage blocked.
    }
  };

  const q = query.trim().toLowerCase();
  const rank = (l: Language) => (recent.includes(l.code) ? recent.indexOf(l.code) : recent.length);
  const list = isOpen
    ? languages
        .filter((l) => props.allowAuto || l.code !== 'auto')
        .map((l) => ({ ...l, own: nativeName(l) }))
        .filter((l) => !q || `${l.name} ${l.own}`.toLowerCase().includes(q))
        .sort((a, b) => (q ? 0 : rank(a) - rank(b)))
    : [];

  return (
    <>
      <button
        type="button"
        onClick={open}
        aria-label={props.label}
        aria-haspopup="dialog"
        className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 rounded-lg border bg-background px-3 text-sm font-medium sm:w-64 sm:flex-none"
      >
        <span className="truncate">{languages.find((l) => l.code === props.value)?.name ?? props.value}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>

      <dialog
        ref={ref}
        aria-label={props.label}
        onClose={() => setIsOpen(false)}
        onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
        className="w-[min(24rem,calc(100vw-2rem))] rounded-2xl border bg-card p-0 text-card-foreground backdrop:bg-black/50"
      >
        {isOpen && (
        <div className="flex h-[min(32rem,75dvh)] flex-col">
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              // Stops the same keypress from re-clicking the button that regains focus.
              e.preventDefault();
              if (list[0]) pick(list[0].code);
            }}
            placeholder="Search languages"
            aria-label="Search languages"
            className="border-b bg-transparent px-4 py-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          />
          <ul className="flex-1 overflow-y-auto p-2">
            {list.map((l) => (
              <li key={l.code}>
                <button
                  type="button"
                  onClick={() => pick(l.code)}
                  aria-current={l.code === props.value}
                  className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-3 text-left text-sm hover:bg-muted aria-[current=true]:text-primary"
                >
                  <span>{l.name}</span>
                  <span className="text-muted-foreground" lang={l.code}>{l.own}</span>
                </button>
              </li>
            ))}
            {!list.length && <li className="p-3 text-sm text-muted-foreground">No match.</li>}
          </ul>
        </div>
        )}
      </dialog>
    </>
  );
}
