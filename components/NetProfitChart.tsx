'use client';

import { useState } from 'react';
import { baht } from '@/lib/format';

export type ProfitDay = { key: string; label: string; short: string; profit: number; losses: number };

const GREEN = '#15803d';
const RED = '#dc2626';

/**
 * v12: net profit per day (profit from sales less what goods taken out of stock cost) as bars from
 * a zero line: green above it, red below it, so a day that lost money goes down and cannot be
 * mistaken for a quiet day. Touch or hover a day to read the sum. Pure SVG.
 */
export default function NetProfitChart({ days, height = 170, title }: { days: ProfitDay[]; height?: number; title: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const n = days.length;
  if (!n) return null;
  const net = days.map((d) => d.profit - d.losses);
  const hi = Math.max(0, ...net);
  const lo = Math.min(0, ...net);
  const top = hi > 0 ? niceCeil(hi) : 0;
  const bottom = lo < 0 ? -niceCeil(-lo) : 0;
  const span = top - bottom || 1;
  const y = (v: number) => ((top - v) / span) * 100;
  const zero = y(0);
  const step = 100 / n;
  const barW = Math.min(step * 0.7, 6);
  const labelEvery = Math.ceil(n / 8);
  const pick = (clientX: number, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const t = Math.min(Math.max((clientX - r.left) / r.width, 0), 0.9999);
    setHover(Math.floor(t * n));
  };
  const shown = hover ?? null;

  return (
    <figure className="select-none" aria-label={title}>
      <div className="mb-2 flex min-h-10 items-end justify-between gap-2 text-sm">
        {shown !== null ? (
          <p>
            <span className="text-slate-500">{days[shown].label}</span>{' '}
            <span className="font-bold tabular-nums" style={{ color: net[shown] < 0 ? RED : GREEN }}>
              {net[shown] < 0 ? `−${baht(-net[shown])}` : baht(net[shown])}
            </span>
            <span className="block text-xs text-slate-500">
              กำไรขาย {baht(days[shown].profit)}
              {days[shown].losses > 0 && <> · เงินที่หายไป −{baht(days[shown].losses)}</>}
            </span>
          </p>
        ) : (
          <p className="text-slate-500">แตะหรือเลื่อนบนกราฟเพื่อดูกำไรสุทธิแต่ละวัน</p>
        )}
        <p className="shrink-0 text-xs text-slate-400 tabular-nums">
          {top > 0 && <>บน {baht(top)}</>}
          {top > 0 && bottom < 0 && ' · '}
          {bottom < 0 && <>ล่าง −{baht(-bottom)}</>}
        </p>
      </div>
      <div
        className="relative touch-pan-y"
        style={{ height }}
        onMouseMove={(e) => pick(e.clientX, e.currentTarget)}
        onMouseLeave={() => setHover(null)}
        onTouchStart={(e) => pick(e.touches[0].clientX, e.currentTarget)}
        onTouchMove={(e) => pick(e.touches[0].clientX, e.currentTarget)}
      >
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
          {shown !== null && (
            <rect x={shown * step} y={0} width={step} height={100} fill="#0f172a" fillOpacity="0.06" />
          )}
          {net.map((v, i) => {
            const h = Math.abs(y(v) - zero);
            return (
              <rect
                key={days[i].key}
                x={i * step + (step - barW) / 2}
                y={v >= 0 ? zero - h : zero}
                width={barW}
                height={v === 0 ? 0.6 : Math.max(h, 0.6)}
                fill={v < 0 ? RED : GREEN}
              />
            );
          })}
          <line x1={0} x2={100} y1={zero} y2={zero} stroke="#475569" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        </svg>
        {/* keyboard: one stop per day */}
        <div className="absolute inset-0 flex opacity-0">
          {days.map((d, i) => (
            <button
              key={d.key}
              type="button"
              aria-label={`${d.label} กำไรสุทธิ ${baht(net[i])}`}
              className="h-full flex-1"
              onFocus={() => setHover(i)}
              onClick={() => setHover(i)}
            />
          ))}
        </div>
      </div>
      <div className="mt-1 flex text-[11px] text-slate-500">
        {days.map((d, i) => (
          <span key={d.key} className="flex-1 whitespace-nowrap text-center">
            {i % labelEvery === 0 || i === n - 1 ? d.short : ''}
          </span>
        ))}
      </div>
      <figcaption className="sr-only">
        {title}: {days.map((d, i) => `${d.label} ${baht(net[i])}`).join(', ')}
      </figcaption>
    </figure>
  );
}

/** A round number just above v, for the top and bottom of the chart. */
function niceCeil(v: number) {
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}
