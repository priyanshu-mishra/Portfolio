import Link from 'next/link';
import { site } from '@/content/site';
import { Clock } from './Clock';
import { SinceLastVisit } from './SinceLastVisit';
import { commitDays, labChanges } from '@/lib/lab';
import { SearchButton } from './SearchButton';
import { SoundToggle } from './SoundToggle';
import { BackToHub } from './BackToHub';

export const RAIL = [
  { id: 'about', label: 'About' },
  { id: 'path', label: 'Path' },
  { id: 'work', label: 'Work' },
  { id: 'blog', label: 'Blog' },
  { id: 'side', label: 'Side quests' },
  { id: 'kit', label: 'Kit' },
  { id: 'contact', label: 'Contact' },
] as const;

export function Header() {
  return (
    <header className="bar">
      <div className="whowrap">
        <Link className="who" href="/#about">{site.name}</Link>
        <BackToHub />
      </div>
      <nav className="rail" aria-label="Sections">
        {RAIL.map((r) => (r.id === 'blog'
          ? <Link key={r.id} href="/writing">{r.label}</Link>
          : <Link key={r.id} href={`/#${r.id}`} data-for={r.id}>{r.label}</Link>
        ))}
      </nav>
      <div className="mono clockwrap">
        <span><SoundToggle /><SearchButton /><span className="at"> Frankfurt <Clock /></span></span>
        <SinceLastVisit changes={labChanges()} commitDays={commitDays()} />
      </div>
    </header>
  );
}
