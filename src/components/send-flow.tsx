'use client';

import * as React from 'react';

import { composeAction, readBackAction } from '@/app/assist-actions';
import { ResultSkeleton } from '@/components/result-skeleton';
import { Choice, MyLanguage, type Mine } from '@/components/choice';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { TimeoutError, withTimeout } from '@/lib/with-timeout';

const SAVED_DRAFT = 'meaningit:send-draft';
const PEOPLE = [['boss', 'Boss'], ['elder', 'Elder'], ['client', 'Client'], ['friend', 'Friend']] as const;
type Draft = { message: string; caution: string; readback: string; checked: string; mine: Mine };

export function SendFlow({ theirLanguage, languageCode, isPrivate }: {
  theirLanguage: string;
  languageCode: string;
  isPrivate: boolean;
}) {
  const [recipient, setRecipient] = React.useState<(typeof PEOPLE)[number][0]>('boss');
  const [mine, setMine] = React.useState<Mine>('Hinglish');
  const [need, setNeed] = React.useState('');
  const [draft, setDraft] = React.useState<Draft | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [note, setNote] = React.useState('');

  // Blocks a second tap before the button has re-rendered as disabled.
  const running = React.useRef(false);
  // Changes whenever an answer that is still on its way is no longer wanted.
  const version = React.useRef(0);

  // Bring back what was being typed before the tab was closed.
  React.useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SAVED_DRAFT) ?? 'null');
      if (typeof saved?.need !== 'string') return;
      setNeed(saved.need.slice(0, 1000));
      if (PEOPLE.some(([id]) => id === saved.recipient)) setRecipient(saved.recipient);
    } catch {
      // Storage blocked or damaged.
    }
  }, []);

  // Autosave after a short pause. Private mode keeps nothing.
  React.useEffect(() => {
    const timer = setTimeout(() => {
      try {
        if (isPrivate || !need.trim()) localStorage.removeItem(SAVED_DRAFT);
        else localStorage.setItem(SAVED_DRAFT, JSON.stringify({ need, recipient }));
      } catch {
        // Storage blocked: typing still works.
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [need, recipient, isPrivate]);

  // A draft for a different person or language must not be sent by mistake.
  React.useEffect(() => {
    version.current++;
    setDraft(null);
  }, [recipient, theirLanguage]);

  const call = async (work: (isCurrent: () => boolean) => Promise<string | void>) => {
    if (running.current) return;
    running.current = true;
    const started = version.current;
    const isCurrent = () => started === version.current;
    setBusy(true);
    setNote('');
    try {
      const message = await work(isCurrent);
      if (isCurrent()) setNote(message || '');
    } catch (e) {
      if (isCurrent())
        setNote(
          e instanceof TimeoutError
            ? 'This is taking too long. Please try again.'
            : 'Could not reach the server. Please try again.',
        );
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  const write = () =>
    call(async (isCurrent) => {
      setDraft(null);
      // Two AI requests of up to 45 s each.
      const r = await withTimeout(composeAction({ need, recipient, theirLanguage, myLanguage: mine }), 100_000);
      if (!isCurrent()) return;
      if (!r.success) return r.error;
      setDraft({ ...r.data, checked: r.data.message, mine });
    });

  const recheck = (d: Draft) =>
    call(async (isCurrent) => {
      const r = await withTimeout(readBackAction({ message: d.message, myLanguage: mine }), 60_000);
      if (!isCurrent()) return;
      if (!r.success) return r.error;
      setDraft({ ...d, readback: r.data, checked: d.message, mine, caution: '' });
    });

  const share = async (message: string) => {
    try {
      if (navigator.share) await navigator.share({ text: message });
      else {
        await navigator.clipboard.writeText(message);
        setNote('Copied. Paste it into your chat.');
      }
    } catch {
      // Share sheet closed by the person.
    }
  };

  const stale = draft !== null && (draft.message !== draft.checked || draft.mine !== mine);

  return (
    <div className="mx-auto grid max-w-xl items-start gap-4 lg:items-stretch lg:max-w-none lg:grid-cols-2 lg:gap-8">
      <div className="flex flex-col gap-4">
      <Choice label="Who is it for?" options={PEOPLE} value={recipient} onChange={setRecipient} />
      <Textarea value={need} onChange={(e) => setNeed(e.target.value)} maxLength={1000} dir="auto"
        aria-label="What do you need to say?" className="min-h-28 text-base"
        placeholder="What do you need to say? e.g. kal chhutti chahiye, ghar pe kaam hai" />
      {need && (
        <div className="-mt-2 flex items-center justify-between text-xs text-muted-foreground">
          <span>{isPrivate ? 'Private: not saved' : 'Draft saved on this device'}</span>
          <Button type="button" variant="ghost" size="sm" onClick={() => { version.current++; setNeed(''); setDraft(null); }}>
            Clear
          </Button>
        </div>
      )}
      <MyLanguage value={mine} onChange={setMine} label="Read it back to me in" />
      <Button type="button" className="min-h-12 text-base" disabled={busy || need.trim().length < 3} onClick={() => void write()}>
        {busy ? 'Working…' : `Write it in ${theirLanguage}`}
      </Button>
      <p className="text-sm text-muted-foreground empty:-mt-4" role="status">{note}</p>
      </div>

      {!draft && busy && <ResultSkeleton label="Writing your message" />}

      {!draft && !busy && (
        <div className="hidden self-stretch rounded-2xl border border-dashed p-8 lg:flex lg:flex-col lg:justify-center">
          <p className="font-display text-3xl">Your message will appear here.</p>
          <p className="mt-2 text-muted-foreground">With how they’ll read it, before you share.</p>
        </div>
      )}

      {draft && (
        <section className="flex flex-col gap-3" aria-label="Review before sending">
          <Textarea value={draft.message} onChange={(e) => setDraft({ ...draft, message: e.target.value })}
            dir="auto" lang={languageCode} aria-label="Your message, editable" maxLength={3000}
            className="text-lg leading-relaxed [field-sizing:content] lg:min-h-40 lg:flex-1" />
          <div className="border-l-2 border-primary pl-3">
            <p className="text-xs text-muted-foreground">They’ll read (AI check, not a guarantee)</p>
            <p dir="auto" className="mt-1 break-words">
              {stale ? 'Changed. Check again before sharing.' : draft.readback}
            </p>
          </div>
          {draft.caution && !stale && <p className="rounded-xl bg-muted px-3 py-2 text-sm">{draft.caution}</p>}
          <Button type="button" className="min-h-12" disabled={busy || !draft.message.trim()}
            onClick={() => void (stale ? recheck(draft) : share(draft.message))}>
            {stale ? 'Check again' : 'Share'}
          </Button>
        </section>
      )}
    </div>
  );
}