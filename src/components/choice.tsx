'use client';

import * as React from 'react';

/** Segmented control built on native radios. */
export function Choice<T extends string>({ label, options, value, onChange }: {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (value: T) => void;
}) {
  const name = React.useId();
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-medium">{label}</legend>
      <div className="flex gap-1 rounded-xl bg-muted p-1">
        {options.map(([v, text]) => (
          <label key={v} className="min-w-0 flex-1 cursor-pointer">
            <input type="radio" name={name} className="peer sr-only" checked={value === v} onChange={() => onChange(v)} />
            <span className="flex min-h-10 items-center justify-center rounded-lg text-sm text-muted-foreground peer-checked:bg-card peer-checked:font-semibold peer-checked:text-foreground peer-checked:shadow-sm peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
              {text}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export type Mine = 'Hinglish' | 'Hindi' | 'English';
const MINE = [['Hinglish', 'Hinglish'], ['Hindi', 'हिन्दी'], ['English', 'English']] as const;

export function MyLanguage(props: { label: string; value: Mine; onChange: (v: Mine) => void }) {
  return <Choice {...props} options={MINE} />;
}
