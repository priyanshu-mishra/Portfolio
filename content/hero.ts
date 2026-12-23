import type { FormId } from '@/components/stage/forms';

/**
 * The hero's ten glimpses. Each one reshapes the particles, changes the role under the name, and links to
 * the part of the site it belongs to. Figures: Aegis snapshot (public/data/aegis-var.json), recorded Apex run
 * (public/forms/apex.json), content/path.ts, content/side.ts.
 */
export interface Glimpse { form: FormId; label: string; role: string; line: string; href: string; link: string }

export const GLIMPSES: Glimpse[] = [
  { form: 'network', label: 'Everything', role: 'software engineer.', line: 'Everything on this site, and what joins it. Point at a node to follow its links.', href: '#path', link: 'Start with the path' },
  { form: 'record', label: 'Risk', role: 'risk modeller.', line: '31,338 risk forecasts, all published. The 1,058 that broke hang below in red.', href: '/work/aegis', link: 'Open Aegis: risk' },
  { form: 'book', label: 'Markets', role: 'fintech student.', line: 'A market I built for trading agents to fail in, at the moment I crash it.', href: '/work/apex-arena', link: 'Open Apex Arena' },
  { form: 'ship', label: 'Sea', role: 'signal watcher.', line: 'I wrote real-time anomaly detection for Indian Navy telemetry. This ship is only a drawing.', href: '/work/naval-telemetry', link: 'Open Naval telemetry' },
  { form: 'earth', label: 'Places', role: 'frequent mover.', line: 'Eleven places so far, from Bhubaneswar to Frankfurt.', href: '#path', link: 'Fly the route' },
  { form: 'frame', label: 'Interfaces', role: 'interface designer.', line: 'I design what I build, including this site.', href: '/colophon', link: 'See how it is made' },
  { form: 'waves', label: 'Sound', role: 'music producer.', line: 'I write and produce. Timing matters more than notes.', href: '/side#music', link: 'Play something' },
  { form: 'belt', label: 'Mat', role: 'blue belt.', line: 'Jiu-jitsu, a weekly lesson in what pressure does to a plan.', href: '/side#jiu-jitsu', link: 'Step on the mat' },
  { form: 'iris', label: 'Light', role: 'photographer.', line: 'Framing is deciding what to leave out.', href: '/side#photography', link: 'Look through the lens' },
  { form: 'portrait', label: 'Person', role: 'engineer.', line: 'Computer engineering at NYU Abu Dhabi, now FinTech at Frankfurt School. I build things and then try to break them.', href: '#contact', link: 'Say hello' },
];
