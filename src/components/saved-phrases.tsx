'use client';

import * as React from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

type Phrase = { source: string; translation: string; lang: string };
const KEY = 'meaningit:saved';

/** Phrases the person chose to keep. Stored only in this browser. */
export function SavedPhrases({ current, canSave }: { current: Phrase; canSave: boolean }) {
  const [items, setItems] = React.useState<Phrase[]>([]);

  React.useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
      if (Array.isArray(saved)) setItems(saved.filter((p) => p?.source && p?.translation));
    } catch {
      // Storage blocked or damaged.
    }
  }, []);

  const store = (next: Phrase[]) => {
    setItems(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Still usable until reload.
    }
  };
  const same = (p: Phrase) => p.translation === current.translation && p.source === current.source;
  const saved = items.some(same);

  return (
    <div className="flex flex-col gap-2">
      {canSave && current.translation && (
        <Button type="button" variant="ghost" size="sm" className="self-end" disabled={saved}
          onClick={() => store([current, ...items].slice(0, 50))}>
          {saved ? 'Saved' : 'Save phrase'}
        </Button>
      )}
      {items.length > 0 && (
        <details className="rounded-xl bg-muted/50 px-3 py-2">
          <summary className="cursor-pointer text-sm font-medium">Saved ({items.length})</summary>
          <ul className="mt-2 max-h-64 divide-y overflow-y-auto">
            {items.map((p, i) => (
              <li key={`${p.source}-${p.translation}`} className="flex items-center gap-2 py-2">
                <div className="min-w-0 flex-1 break-words text-sm">
                  <p className="text-muted-foreground" dir="auto">{p.source}</p>
                  <p dir="auto" lang={p.lang}>{p.translation}</p>
                </div>
                <Button type="button" variant="ghost" size="icon" aria-label="Delete saved phrase"
                  onClick={() => store(items.filter((_, n) => n !== i))}>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
