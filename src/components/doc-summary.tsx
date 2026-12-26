'use client';

import * as React from 'react';
import { TriangleAlert } from 'lucide-react';

import { summarizeAction } from '@/app/assist-actions';
import { MyLanguage, type Mine } from '@/components/choice';
import { ResultSkeleton } from '@/components/result-skeleton';
import { Button } from '@/components/ui/button';
import { readDocument } from '@/lib/read-document';
import { TimeoutError, withTimeout } from '@/lib/with-timeout';

type Summary = { about: string; actions: string[]; datesMoney: string[]; watchOut: string[] };
const SECTIONS = [['actions', 'What do I need to do?'], ['datesMoney', 'Dates and money'], ['watchOut', 'Watch out for']] as const;

export function DocSummary() {
  const [mine, setMine] = React.useState<Mine>('Hinglish');
  const [file, setFile] = React.useState<File | null>(null);
  const [summary, setSummary] = React.useState<Summary | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const latest = React.useRef(0);
  const input = React.useRef<HTMLInputElement>(null);

  const clear = () => {
    latest.current++;
    setSummary(null);
    setError('');
    setBusy(false);
  };

  const explain = async (chosen: File) => {
    clear();
    const id = latest.current;
    setBusy(true);
    const fail = (reason: string) => {
      if (id === latest.current) setError(reason);
    };
    try {
      let text: string;
      try {
        text = (await readDocument(chosen)).trim();
      } catch (e) {
        const name = e instanceof Error ? e.name : '';
        if (name === 'PasswordException') return fail('This PDF is password-protected. Remove the password and upload it again.');
        // readDocument's own messages are plain Errors written for people.
        if (name === 'Error' && e instanceof Error) return fail(e.message);
        return fail('The text could not be extracted. The file may be damaged.');
      }
      const words = text ? text.split(/\s+/).length : 0;
      if (words > 3000 || text.length > 20_000)
        return fail(`The document is too long (${words} words). The limit is about 3,000; nothing was summarised.`);
      if (text.length < 20) return fail('No readable text was found. Scanned or photographed pages are not supported yet.');
      const r = await withTimeout(summarizeAction({ text, myLanguage: mine }), 60_000);
      if (id !== latest.current) return;
      if (r.success) setSummary(r.data);
      else setError(r.error);
    } catch (e) {
      fail(
        e instanceof TimeoutError
          ? 'The AI service took too long to answer. Please try again.'
          : 'The server could not be reached. Check your internet connection and try again.',
      );
    } finally {
      if (id === latest.current) setBusy(false);
    }
  };

  return (
    <div className="mx-auto grid max-w-xl items-start gap-4 lg:max-w-none lg:grid-cols-2 lg:gap-8">
      <div className="flex flex-col gap-4">
      <MyLanguage label="Explain it to me in" value={mine} onChange={(v) => { setMine(v); clear(); }} />
      <label className="flex cursor-pointer flex-col items-center gap-1 rounded-2xl border border-dashed p-6 text-center focus-within:ring-2 focus-within:ring-ring">
        <span className="break-all font-medium">{file?.name ?? 'Choose a document'}</span>
        <span className="text-sm text-muted-foreground">PDF, DOCX or TXT, up to about 3,000 words</span>
        <input ref={input} type="file" accept=".pdf,.docx,.txt" className="sr-only" aria-label="Choose a document"
          onChange={(e) => { clear(); setFile(e.target.files?.[0] ?? null); e.target.value = ''; }} />
      </label>
      {file && (
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" className="min-h-11" onClick={() => { clear(); setFile(null); }}>
            Clear
          </Button>
          <Button type="button" variant="outline" className="min-h-11" onClick={() => input.current?.click()}>
            Upload different
          </Button>
        </div>
      )}
      <p className="text-xs text-muted-foreground">The file stays on your device. Its text is sent to the AI and is not cached.</p>
      <Button type="button" className="min-h-12 text-base" disabled={!file || busy} onClick={() => file && void explain(file)}>
        {busy ? 'Reading…' : 'Explain this document'}
      </Button>
      {error && (
        <div role="alert" ref={(el) => el?.scrollIntoView({ block: 'nearest' })}
          className="flex scroll-mb-24 gap-3 rounded-xl border-2 border-destructive bg-destructive/15 p-4">
          <TriangleAlert className="mt-0.5 h-6 w-6 shrink-0 text-foreground" aria-hidden="true" />
          <div>
            <p className="text-base font-semibold">Couldn’t explain this document</p>
            <p className="mt-1 text-base">{error}</p>
          </div>
        </div>
      )}
      </div>

      {busy && <ResultSkeleton label="Reading your document" />}

      {!summary && !busy && (
        <div className="hidden self-stretch rounded-2xl border border-dashed p-8 lg:flex lg:flex-col lg:justify-center">
          <p className="font-display text-3xl">What it means for you.</p>
          <p className="mt-2 text-muted-foreground">What it is, what to do, dates and money, and risks.</p>
        </div>
      )}
      {summary && (
        <section className="flex flex-col gap-4" dir="auto">
          <h2 className="text-lg font-semibold">Document summary</h2>
          <p className="rounded-xl bg-muted px-3 py-2 text-sm">AI summary. Check dates and amounts in the original.</p>
          <div><h3 className="font-semibold">What is this?</h3><p>{summary.about}</p></div>
          {SECTIONS.filter(([key]) => summary[key].length > 0).map(([key, title]) => (
            <div key={key}>
              <h3 className="font-semibold">{title}</h3>
              <ul className="list-disc pl-5">{summary[key].map((item, i) => <li key={i}>{item}</li>)}</ul>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}