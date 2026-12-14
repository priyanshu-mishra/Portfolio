import Link from 'next/link';
import { currentNow, formatDayMonth } from '@/content/now';

export function NowLine() {
  return (
    <span className="nowline">
      Now · {formatDayMonth(currentNow.asOf)}: {currentNow.headline}{' '}
      <Link href="/now">log</Link>
    </span>
  );
}
