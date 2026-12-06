import Link from 'next/link';

export function SiteHeader() {
  return (
    <header className="top">
      <Link className="logo" href="/" aria-label="yearbit home">
        year<b>bit</b>
      </Link>
      <nav className="nav" aria-label="Main">
        <Link className="link" href="/#how">
          How it works
        </Link>
        <a className="btn" href="https://github.com/sahilsaini5/yrbit" target="_blank" rel="noopener noreferrer">
          <span className="star" aria-hidden="true">
            ★
          </span>{' '}
          <span>
            Star<span className="btn-more"> on GitHub</span>
          </span>
        </a>
      </nav>
    </header>
  );
}
