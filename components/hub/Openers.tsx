import { site } from '@/content/site';

/** Ready-made first lines: each opens an email with the subject filled in. */
const OPENERS = [
  { label: 'I have a strange idea', subject: 'I have a strange idea' },
  { label: 'We’re hiring', subject: 'We’re hiring, and thought of you' },
  { label: 'Your model is wrong', subject: 'Your model is wrong, and here’s why' },
  { label: 'I beat your fighting game', subject: 'I beat your fighting game' },
  { label: 'Let’s argue about AI', subject: 'Let’s argue about AI' },
  { label: 'I found a bug', subject: 'I found a bug on your site' },
];

export function Openers() {
  if (!site.email) return null;
  return (
    <ul className="openers rv" aria-label="Start an email">
      {OPENERS.map((o) => <li key={o.label}><a href={`mailto:${site.email}?subject=${encodeURIComponent(o.subject)}`}>{o.label}</a></li>)}
    </ul>
  );
}
