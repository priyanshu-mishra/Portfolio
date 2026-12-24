import type { FormId } from '@/components/stage/forms';

/**
 * The hero's ten glimpses. Each one reshapes the particles, changes the role under the name, and links to
 * the part of the site it belongs to. The marbles under Risk are the 1,741 days in
 * public/data/aegis-var.json, the skyline under Photography is OpenStreetMap's.
 */
export interface Glimpse { form: FormId; label: string; role: string; line: string; href: string; link: string }

export const GLIMPSES: Glimpse[] = [
  { form: 'network', label: 'Everything', role: 'builder.', line: 'This is a map of my projects, places and interests. Point at a dot to see what it connects to.', href: '#path', link: 'Start with where I’ve been' },
  { form: 'ai', label: 'AI', role: 'AI enthusiast.', line: 'This is roughly how a model learns: each grain keeps rolling downhill. Press the ground and they find another way.', href: '/work/aegis-credit', link: 'See AI that isn’t allowed to make up numbers' },
  { form: 'safety', label: 'AI safety', role: 'AI safety advocate.', line: 'They were meant to stay in the ring. They were rewarded for staying near the light. Move the light and watch.', href: '/side/careful', link: 'Try writing the reward yourself' },
  { form: 'marbles', label: 'Risk', role: 'risk modeller.', line: 'One marble for each of 1,741 trading days, dropped where that day’s return landed. Slide the glass to set a loss limit, and the days that broke it turn red.', href: '/work/aegis', link: 'See the risk model' },
  { form: 'tides', label: 'Markets', role: 'fintech student.', line: 'Buyers push one way, sellers push the other, and the line between them is the price. Give one side a shove.', href: '/work/apex-arena', link: 'See the market simulator' },
  { form: 'layout', label: 'Interfaces', role: 'design tinkerer.', line: 'I design the things I build, including this page. Move the blocks around.', href: '/side/loud-letters', link: 'Play with some type' },
  { form: 'chimes', label: 'Sound', role: 'music maker.', line: 'I write and produce music. Run through the chimes: each one is cut to the length of its note, and they ring if you turn the sound on.', href: '/side/hum', link: 'Hum a tune and hear an orchestra play it' },
  { form: 'lens', label: 'Photography', role: 'photographer.', line: 'What a lens does to Frankfurt: it lands on the sensor upside down. Move across to focus, up and down to open the iris.', href: '/side/darkroom', link: 'Develop a photo' },
  { form: 'earth', label: 'Places', role: 'frequent mover.', line: 'Eleven places so far, from Bhubaneswar to Frankfurt.', href: '#path', link: 'See them on the globe' },
  { form: 'portrait', label: 'Person', role: 'master’s student.', line: 'I studied computer engineering in Abu Dhabi and I’m doing a master’s in FinTech in Frankfurt. That’s me in the dots.', href: '#contact', link: 'Say hello' },
];
