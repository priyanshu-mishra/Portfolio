import Link from 'next/link';
import { currentNow, formatDayMonth } from '@/content/now';

export function NowLine() {
  return (
    <span className="nowline">
      As of {formatDayMonth(currentNow.asOf)}: {currentNow.headline}{' '}
      <Link href="/now">Read the log</Link>
    </span>
  );
}
