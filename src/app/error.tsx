'use client'; // Error boundaries must be Client Components

import Link from 'next/link';
import { useEffect } from 'react';
import { ErrorScreen } from '@/components/ErrorScreen';

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error('[yearbit]', error);
  }, [error]);

  return (
    <main>
      <ErrorScreen
        code="500"
        kicker="Something went wrong"
        title="The press jammed."
        body="Something broke on our side while printing. Try again, and if it keeps happening, open an issue on GitHub."
      >
        <button type="button" className="btn primary" onClick={() => retry()}>
          Try again <span aria-hidden="true">↻</span>
        </button>
        <Link className="btn" href="/">
          Back home
        </Link>
      </ErrorScreen>
    </main>
  );
}
