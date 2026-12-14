import Link from 'next/link';
import { formatPartial, formatRange, type LogEntry, type NowVersion } from '@/content/now';
import './now.css';

const REPO = 'https://github.com/priyanshu-mishra/Portfolio';

/** A source token becomes a link only when it points somewhere public. */
function sourceToken(token: string): { label: string; href?: string } {
  if (token.startsWith('https://')) return { label: token.replace(/^https:\/\//, '').replace(/\/commits\/main$/, ' commits'), href: token };
  const sha = /^git ([0-9a-f]{7,40})$/.exec(token);
  if (sha) return { label: `commit ${sha[1]}`, href: `${REPO}/commit/${sha[1]}` };
  const path = token.split(' ')[0];
  if (path.startsWith('content/')) return { label: path.replace(/^content\/(projects\/)?/, ''), href: `${REPO}/blob/main/${path}` };
  if (path.startsWith('docs/research/')) return { label: path.replace(/^docs\/research\//, ''), href: `${REPO}/blob/main/${path}` };
  return { label: token };
}

export function Source({ source }: { source: string }) {
  const tokens = source.split('; ').map(sourceToken);
  return (
    <span className="mono now-src">
      source:{' '}
      {tokens.map((t, i) => (
        <span key={i}>
          {i > 0 && ', '}
          {t.href ? <a href={t.href} rel="noopener">{t.label}</a> : t.label}
        </span>
      ))}
    </span>
  );
}

function Fact({ text, href }: { text: string; href?: string }) {
  if (!href) return <>{text}</>;
  return href.startsWith('/') ? <Link href={href}>{text}</Link> : <a href={href} rel="noopener">{text}</a>;
}

export function CurrentNow({ version }: { version: NowVersion }) {
  return (
    <section className="now-current" aria-labelledby="now-current-h">
      <h2 id="now-current-h">As of {formatPartial(version.asOf)}</h2>
      <p className="now-headline">{version.headline}</p>
      <ul className="now-lines">
        {version.lines.map((l) => (
          <li key={l.text}>
            <Fact text={l.text} href={l.href} />
            <Source source={l.source} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function NowLog({ entries }: { entries: LogEntry[] }) {
  return (
    <ol className="now-log">
      {entries.map((e) => (
        <li key={`${e.date}-${e.text}`} data-kind={e.kind}>
          <time className="mono now-date" dateTime={e.end ? `${e.date}/${e.end}` : e.date}>{formatRange(e.date, e.end)}</time>
          <div className="now-body">
            <p><Fact text={e.text} href={e.href} /></p>
            <p className="now-meta mono">
              {e.kind} · <Source source={e.source} /> · added {formatPartial(e.added)}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function EarlierVersions({ versions }: { versions: NowVersion[] }) {
  return (
    <details className="now-earlier">
      <summary>Earlier versions of this line ({versions.length})</summary>
      <ol className="now-versions">
        {versions.map((v, i) => (
          <li key={v.asOf}>
            <time className="mono now-date" dateTime={v.asOf}>{formatPartial(v.asOf)}</time>
            <div className="now-body">
              <p>{v.headline}</p>
              {i === 0 && <p className="now-meta mono">current</p>}
              {v.lines.length > 0 && (
                <ul className="now-lines">
                  {v.lines.map((l) => <li key={l.text}><Fact text={l.text} href={l.href} /></li>)}
                </ul>
              )}
            </div>
          </li>
        ))}
      </ol>
    </details>
  );
}
