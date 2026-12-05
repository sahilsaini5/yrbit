import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { ResultView } from '@/components/result/ResultView';
import { getYear } from '@/lib/get-year';
import { isValidUsername, normalizeUsername } from '@/lib/username';

/*
 * /<username>: that user's poster, so links are shareable.
 * The username is request-time data under Cache Components, so it is read inside Suspense.
 * (The dithered loading press, friendly not-found and retry screens arrive in M4.)
 */
export default function UserPage({ params }: PageProps<'/[username]'>) {
  return (
    <main>
      <Suspense fallback={<Pending />}>
        <UserYear params={params} />
      </Suspense>
    </main>
  );
}

async function UserYear({ params }: { params: PageProps<'/[username]'>['params'] }) {
  const { username } = await params;
  const login = normalizeUsername(username);
  if (username.length > 100 || !isValidUsername(login)) notFound();

  const result = await getYear(login);
  if (result.ok) return <ResultView stats={result.stats} />;
  if (result.code === 'not_found') notFound();
  return (
    <div className="pending">
      <p className="kicker">
        <span className="dot" />
        {result.code === 'rate_limited' ? 'GitHub asked us to slow down. Try again in a minute.' : "We couldn't reach GitHub. Try again in a minute."}
      </p>
    </div>
  );
}

function Pending() {
  return (
    <div className="pending" aria-live="polite">
      <p className="kicker">
        <span className="dot" />
        Printing your year…
      </p>
    </div>
  );
}
