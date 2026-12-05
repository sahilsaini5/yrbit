import Link from 'next/link';

export function SiteHeader() {
  return (
    <header className="top">
      <Link className="logo" href="/" aria-label="yearbit home">
        year<b>bit</b>
      </Link>
      <nav className="nav">
        <a className="btn" href="https://github.com/sahilsaini5/yearbit" target="_blank" rel="noopener noreferrer">
          <span className="star" aria-hidden="true">
            ★
          </span>{' '}
          Star on GitHub
        </a>
      </nav>
    </header>
  );
}
