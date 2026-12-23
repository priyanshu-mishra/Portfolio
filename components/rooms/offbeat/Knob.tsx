import { useRef, type CSSProperties } from 'react';

/** A knurled knob over a real range input: drag up and down, or use the arrow keys. */
export function Knob({ label, value, min, max, step = 1, text, locked, onChange, onReset }: {
  label: string; value: number; min: number; max: number; step?: number; text: string; locked?: boolean;
  onChange: (v: number) => void; onReset?: () => void;
}) {
  const from = useRef<{ y: number; v: number } | null>(null);
  const turn = ((value - min) / (max - min)) * 270 - 135;
  return (
    <label className="ob-knob" data-locked={locked || undefined}>
      <span className="ob-knob-name">{label}</span>
      <span
        className="ob-knob-hit" style={{ '--turn': `${turn}deg` } as CSSProperties} onDoubleClick={onReset}
        onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); from.current = { y: e.clientY, v: value }; e.currentTarget.querySelector('input')!.focus({ preventScroll: true }); }}
        onPointerMove={(e) => {
          const f = from.current; if (!f) return;
          const next = Math.round(Math.min(max, Math.max(min, f.v + ((f.y - e.clientY) / 150) * (max - min))) / step) * step;
          if (next !== value) onChange(Math.round(next * 10) / 10);
        }}
        onPointerUp={() => { from.current = null; }} onPointerCancel={() => { from.current = null; }}
      >
        <input type="range" min={min} max={max} step={step} value={value} aria-label={label} aria-valuetext={text} onChange={(e) => onChange(Number(e.target.value))} />
        <span className="ob-knob-cap" aria-hidden="true" />
      </span>
      <span className="ob-knob-value" aria-hidden="true">{text}</span>
    </label>
  );
}
