'use client';

import Link from 'next/link';
import { ErrorScreen } from './ErrorScreen';
import { usePathSegment } from './usePathLogin';

export function NotFoundScreen() {
  const typed = usePathSegment();
  return (
    <ErrorScreen
      code="404"
      kicker="User not found"
      title={
        typed ? (
          <>
            No one&apos;s home at <span className="at">@{typed}</span>.
          </>
        ) : (
          'Nothing printed here.'
        )
      }
      body="We couldn't find that GitHub account. Usernames are letters, numbers and single hyphens: no spaces, no underscores. Organizations don't have contribution graphs."
    >
      <Link className="btn primary" href="/#print">
        Try another name
      </Link>
    </ErrorScreen>
  );
}
