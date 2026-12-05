import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { PressLoader } from '@/components/PressLoader';
import { ResultView } from '@/components/result/ResultView';
import { YearError } from '@/components/YearError';
import { getYear } from '@/lib/get-year';
import { isValidUsername, normalizeUsername } from '@/lib/username';

/*
 * /<username>: that user's poster, so links are shareable.
 * The username is request-time data under Cache Components, so it is read inside Suspense;
 * the dithered press is the fallback, and it is part of the instant static shell.
 */
export default function UserPage({ params }: PageProps<'/[username]'>) {
  return (
    <main>
      <Suspense fallback={<PressLoader />}>
        <UserYear params={params} />
      </Suspense>
    </main>
  );
}

export async function generateMetadata({ params }: PageProps<'/[username]'>): Promise<Metadata> {
  const login = normalizeUsername((await params).username);
  if (!isValidUsername(login)) return { title: 'Not found · yearbit' };
  const result = await getYear(login); // shared with the page below: one lookup per request
  if (!result.ok && result.code === 'not_found') return { title: 'Not found · yearbit' };
  const name = result.ok ? result.stats.user.login : login; // GitHub's own capitalisation when we have it
  return {
    title: `@${name}'s 2026 on GitHub · yearbit`,
    description: `@${name}'s year in code, printed as a dithered poster.`,
  };
}

async function UserYear({ params }: { params: PageProps<'/[username]'>['params'] }) {
  const { username } = await params;
  const login = normalizeUsername(username);
  if (username.length > 100 || !isValidUsername(login)) notFound();

  const result = await getYear(login);
  if (result.ok) return <ResultView stats={result.stats} />;
  if (result.code === 'not_found') notFound();
  return <YearError code={result.code} />;
}
