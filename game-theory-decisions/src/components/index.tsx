import type { ReactNode } from 'react';

export const FieldRule = ({ children }: { children: ReactNode }) => (
  <aside className="field-rule">
    <strong>FIELD RULE.</strong> {children}
  </aside>
);

export const ModelNote = ({ children }: { children?: ReactNode }) => (
  <p className="model-note">
    {children ?? 'Model output, not a prediction. These results follow only from the payoffs and beliefs you entered; none is measured data.'}
  </p>
);

export const Section = ({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) => (
  <section className="card">
    <h2>{title}</h2>
    {hint && <p className="hint">{hint}</p>}
    {children}
  </section>
);

export interface Point {
  x: number;
  y: number;
}
export interface Series {
  name: string;
  color: string;
  points: Point[];
}

/** Minimal inline-SVG line chart. */
export function LineChart({
  series,
  xLabel,
  yLabel,
  vlines = [],
  width = 520,
  height = 260,
}: {
  series: Series[];
  xLabel: string;
  yLabel: string;
  vlines?: { x: number; label: string }[];
  width?: number;
  height?: number;
}) {
  const m = { l: 44, r: 12, t: 12, b: 36 };
  const all = series.flatMap((s) => s.points);
  if (!all.length) return null;
  const xs = all.map((p) => p.x);
  const ys = all.map((p) => p.y);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  let y0 = Math.min(...ys, 0);
  let y1 = Math.max(...ys);
  if (y1 === y0) y1 = y0 + 1;
  const sx = (x: number) => m.l + ((x - x0) / (x1 - x0 || 1)) * (width - m.l - m.r);
  const sy = (y: number) => height - m.b - ((y - y0) / (y1 - y0)) * (height - m.t - m.b);
  const path = (pts: Point[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(' ');
  const yTicks = [y0, (y0 + y1) / 2, y1];
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${yLabel} versus ${xLabel}`}>
        {yTicks.map((t) => (
          <g key={t}>
            <line x1={m.l} x2={width - m.r} y1={sy(t)} y2={sy(t)} className="grid" />
            <text x={m.l - 6} y={sy(t) + 4} textAnchor="end" className="tick">
              {Number(t.toFixed(2))}
            </text>
          </g>
        ))}
        {[x0, (x0 + x1) / 2, x1].map((t) => (
          <text key={t} x={sx(t)} y={height - m.b + 16} textAnchor="middle" className="tick">
            {Number(t.toFixed(2))}
          </text>
        ))}
        {vlines.map((v) => (
          <g key={v.label}>
            <line x1={sx(v.x)} x2={sx(v.x)} y1={m.t} y2={height - m.b} className="vline" />
            <text x={sx(v.x) + 4} y={m.t + 10} className="tick">
              {v.label}
            </text>
          </g>
        ))}
        {series.map((s) => (
          <path key={s.name} d={path(s.points)} fill="none" stroke={s.color} strokeWidth={2.5} />
        ))}
        <text x={(width + m.l) / 2} y={height - 4} textAnchor="middle" className="axis">
          {xLabel}
        </text>
      </svg>
      <figcaption>
        {series.map((s) => (
          <span key={s.name} className="legend">
            <i style={{ background: s.color }} /> {s.name}
          </span>
        ))}
        <span className="legend muted">Vertical: {yLabel}</span>
      </figcaption>
    </figure>
  );
}
