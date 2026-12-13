'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

/** A quiet way home, shown on every inner route. */
export function BackToHub() {
  const pathname = usePathname();
  if (pathname === '/') return null;
  return <Link className="back mono" href="/">← Back to hub</Link>;
}
