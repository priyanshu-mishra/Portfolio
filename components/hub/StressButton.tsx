'use client';

export function StressButton() {
  return (
    <button
      type="button"
      className="linkish"
      onClick={() => window.dispatchEvent(new Event('stage:stress'))}
    >
      Stress-test this page
    </button>
  );
}
