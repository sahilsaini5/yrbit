import Link from 'next/link';

/* Temporary home until the landing page (M4): try a few real posters. */
export default function Home() {
  return (
    <main className="pending">
      <div>
        <p className="kicker">
          <span className="dot" />
          Your 2026 on GitHub, printed.
        </p>
        <p className="mt-6 flex gap-6 text-[13px]">
          {['sahilsaini5', 'torvalds', 'gaearon'].map((login) => (
            <Link key={login} href={`/${login}`} className="border-b border-dashed border-faint hover:text-accent">
              @{login}
            </Link>
          ))}
        </p>
      </div>
    </main>
  );
}
