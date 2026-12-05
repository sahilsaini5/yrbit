import type { ReactNode } from 'react';

interface ErrorScreenProps {
  code: string;
  kicker: string;
  title: ReactNode;
  body: string;
  children: ReactNode; // actions
}

/** The big dithered status code with a short, friendly explanation. Ported from the preview. */
export function ErrorScreen({ code, kicker, title, body, children }: ErrorScreenProps) {
  return (
    <section className="err">
      <div className="err-inner">
        <div className="code" aria-hidden="true">
          {code}
        </div>
        <div>
          <p className="kicker err-kicker">
            <span className="dot" />
            {kicker}
          </p>
          <h1 className="err-title">{title}</h1>
          <p className="err-body">{body}</p>
          <div className="actions err-actions">{children}</div>
        </div>
      </div>
    </section>
  );
}
