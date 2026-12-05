'use client';

import { useRouter } from 'next/navigation';
import { type CSSProperties, type FormEvent, useEffect, useRef, useState, useTransition } from 'react';
import { isValidUsername, normalizeUsername } from '@/lib/username';

const HINT = 'Public contributions only · no sign-in · about two seconds';
const TRY = ['sahilsaini5', 'torvalds', 'gaearon'];

/** Username in, /<username> out. Validated here first, so a typo never costs a GitHub call. */
export function UsernameForm() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  // A transition, not a flag: it ends when navigation does, so a back button never finds the form stuck.
  const [going, startGoing] = useTransition();

  // "Try another name" from the not-found screen lands on /#print: put the cursor in the field.
  useEffect(() => {
    if (window.location.hash === '#print') inputRef.current?.focus();
  }, []);

  const shake = () => {
    const row = rowRef.current;
    if (!row) return;
    row.classList.remove('shake');
    void row.offsetWidth; // restart the animation
    row.classList.add('shake');
  };

  const go = (login: string) => {
    startGoing(() => router.push(`/${login}`));
  };

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const login = normalizeUsername(inputRef.current?.value ?? '');
    if (!login) {
      setError('Type a GitHub username first.');
      shake();
      inputRef.current?.focus();
      return;
    }
    if (!isValidUsername(login)) {
      setError("That isn't a valid GitHub username: letters, numbers and single hyphens, up to 39 characters.");
      shake();
      inputRef.current?.focus();
      return;
    }
    go(login);
  };

  return (
    <form className="form rise" style={{ '--i': 3 } as CSSProperties} onSubmit={onSubmit} noValidate id="print">
      <div className="field-row" ref={rowRef}>
        <label className="field" htmlFor="u">
          <span className="prefix">github.com/</span>
          <input
            ref={inputRef}
            id="u"
            name="u"
            placeholder="your-username"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={100}
            aria-describedby="hint"
            aria-invalid={error ? true : undefined}
            onChange={() => setError(null)}
          />
        </label>
        <button className="btn primary" type="submit" disabled={going}>
          {going ? 'Printing…' : 'Print my year'} <span aria-hidden="true">→</span>
        </button>
      </div>
      <p className={`hint${error ? ' is-err' : ''}`} id="hint" aria-live="polite">
        {error ?? HINT}
      </p>
      <p className="try">
        try
        {TRY.map((login) => (
          <button
            key={login}
            type="button"
            disabled={going}
            onClick={() => {
              if (inputRef.current) inputRef.current.value = login;
              go(login);
            }}
          >
            {login}
          </button>
        ))}
      </p>
    </form>
  );
}
