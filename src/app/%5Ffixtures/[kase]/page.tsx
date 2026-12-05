import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { ResultView } from '@/components/result/ResultView';
import { fixtureStats, isFixtureCase } from '@/lib/fixtures';
import { io } from 'next/cache';

/* Development only: /_fixtures/<sample|zero|few|huge|long|nolang|full> renders the poster with sample data. */
export default function FixturePage({ params }: PageProps<'/_fixtures/[kase]'>) {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <main>
      <Suspense>
        <Fixture params={params} />
      </Suspense>
    </main>
  );
}

async function Fixture({ params }: { params: PageProps<'/_fixtures/[kase]'>['params'] }) {
  const { kase } = await params;
  if (!isFixtureCase(kase)) notFound();
  await io();
  return <ResultView stats={fixtureStats(kase)} />;
}
