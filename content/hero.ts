import type { FormId } from '@/components/stage/forms';

/**
 * The hero's ten glimpses. Each one reshapes the particles, changes the role under the name, and links to
 * the part of the site it belongs to. The grains are the 1,741 days in
 * public/data/aegis-var.json, the price is the recorded Apex run (public/forms/apex.json), the skyline is OpenStreetMap's.
 */
export interface Glimpse { form: FormId; label: string; role: string; line: string; href: string; link: string }

export const GLIMPSES: Glimpse[] = [
  { form: 'network', label: 'Everything', role: 'software engineer.', line: 'Everything on this site, and what joins it. Point at a node to follow its links.', href: '#path', link: 'Start with the path' },
  { form: 'sand', label: 'Risk', role: 'risk modeller.', line: 'Every grain is one real trading day. Move the limit and see which ones it cannot hold.', href: '/work/aegis', link: 'Open Aegis: risk' },
  { form: 'flock', label: 'Markets', role: 'fintech student.', line: 'Buyers and sellers circle one price. Scare one side and watch the panic travel.', href: '/work/apex-arena', link: 'Open Apex Arena' },
  { form: 'wave', label: 'Sea', role: 'signal watcher.', line: 'I wrote real-time anomaly detection for the Indian Navy. This wave is only a drawing.', href: '/work/naval-telemetry', link: 'Open Naval telemetry' },
  { form: 'earth', label: 'Places', role: 'frequent mover.', line: 'Eleven places so far, from Bhubaneswar to Frankfurt.', href: '#path', link: 'Fly the route' },
  { form: 'layout', label: 'Interfaces', role: 'interface designer.', line: 'I design what I build, and I keep moving things around. The cursor is yours.', href: '/colophon', link: 'See how it is made' },
  { form: 'plate', label: 'Sound', role: 'music producer.', line: 'I write and produce. Sand on a singing plate settles where the note is still.', href: '/side#music', link: 'Play something' },
  { form: 'throw', label: 'Mat', role: 'blue belt.', line: 'Jiu-jitsu, a weekly lesson in what pressure does to a plan. Drag the throw back and forth.', href: '/side#jiu-jitsu', link: 'Step on the mat' },
  { form: 'obscura', label: 'Light', role: 'photographer.', line: 'A dark room with one small hole. Frankfurt’s skyline comes in upside down.', href: '/side#photography', link: 'Look through the lens' },
  { form: 'portrait', label: 'Person', role: 'engineer.', line: 'Computer engineering at NYU Abu Dhabi, now FinTech at Frankfurt School. I build things and then try to break them.', href: '#contact', link: 'Say hello' },
];
