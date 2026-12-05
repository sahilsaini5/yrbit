'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { ErrorScreen } from './ErrorScreen';

interface YearErrorProps {
  code: 'rate_limited' | 'unavailable';
}

const COPY = {
  rate_limited: {
    code: '429',
    kicker: 'Rate limited',
    title: 'The press is busy.',
    body: "GitHub asked us to slow down for a minute. Nothing's wrong with your year. Give it a moment and try again.",
  },
  unavailable: {
    code: '503',
    kicker: 'GitHub unreachable',
    title: "We couldn't reach GitHub.",
    body: "That's usually brief. Nothing's wrong with your year. Give it a moment and try again.",
  },
} as const;

/** Transient GitHub trouble: say so plainly and offer a retry that asks the server again. */
export function YearError({ code }: YearErrorProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const copy = COPY[code];
  return (
    <ErrorScreen code={copy.code} kicker={copy.kicker} title={copy.title} body={copy.body}>
      <button type="button" className="btn primary" disabled={pending} onClick={() => startTransition(() => router.refresh())}>
        {pending ? 'Trying…' : 'Try again'} <span aria-hidden="true">↻</span>
      </button>
      <Link className="btn" href="/">
        Back home
      </Link>
    </ErrorScreen>
  );
}
