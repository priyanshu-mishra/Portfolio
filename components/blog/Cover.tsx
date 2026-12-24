import { facts, picture, type Article } from '@/lib/articles';

/** A post in a list: the picture its thread draws, then the words. The picture says nothing the title does not. */
export function Cover({ a, as: H }: { a: Article; as: 'h2' | 'h3' }) {
  return (
    <a href={a.url} className="cover">
      {/* eslint-disable-next-line @next/next/no-img-element -- already small WebP files, and new ones come from the blog */}
      <span className="pic"><img src={picture(a)} alt="" width={720} height={576} loading="lazy" decoding="async" /></span>
      <H>{a.title}</H><p>{a.summary}</p><span className="facts">{facts(a)}</span>
    </a>
  );
}
