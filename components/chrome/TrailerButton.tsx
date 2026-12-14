'use client';

export function TrailerButton({
  variant = 'cta',
  label = '30 s film',
}: {
  variant?: 'cta' | 'reduced-banner';
  label?: string;
}) {
  const open = () => window.dispatchEvent(new Event('stage:trailer'));

  if (variant === 'reduced-banner') {
    return (
      <p className="reduced-film mono">
        Reduced motion is on:{' '}
        <button type="button" className="film-link" onClick={open}>
          watch the 30 s film instead →
        </button>
      </p>
    );
  }

  return (
    <button type="button" className="linkish" onClick={open}>
      {label}
    </button>
  );
}
