import { io } from 'next/cache';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { PressLoader } from '@/components/PressLoader';
import { ResultView } from '@/components/result/ResultView';
import { YearError } from '@/components/YearError';
import { fixtureStats, isFixtureCase } from '@/lib/fixtures';

/*
 * Development only. /_fixtures/<sample|zero|few|huge|long|nolang|full> renders the poster with sample
 * data; /_fixtures/<press|rate_limited|unavailable> shows a screen that normally flashes by.
 */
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
  if (kase === 'press') return <PressLoader />;
  if (kase === 'rate_limited' || kase === 'unavailable') return <YearError code={kase} />;
  if (!isFixtureCase(kase)) notFound();
  await io();
  return <ResultView stats={fixtureStats(kase)} />;
}
