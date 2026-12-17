'use client';

import { useEffect, useState } from 'react';
import { stockLosses } from '@/lib/api';
import { UNIT_LABELS, baht, errorText, profitTone, qty } from '@/lib/format';
import type { StockLossRow } from '@/types/database';

const REASONS: { key: StockLossRow['reason']; label: string }[] = [
  { key: 'waste', label: 'ของเสีย / หมดอายุ' },
  { key: 'lost', label: 'ของหาย' },
  { key: 'use', label: 'ใช้เอง' },
  { key: 'adjust', label: 'นับสต็อกแล้วไม่ตรง' },
];

/** Money lost: minus, in red. */
const lossText = (v: number) => (v > 0 ? `−${baht(v)}` : baht(0));
const lossTone = (v: number) => (v > 0 ? 'text-red-600' : '');

/**
 * v12: the money that went out with goods taken out of stock for any reason other than a sale
 * (spoiled, lost, own use, a stock count that came up short), at what the goods cost, and the
 * profit once it is taken off. Sits under the day's and the month's totals.
 */
export default function LossSection({ from, to, profit }: { from: string; to: string; profit: number }) {
  const [rows, setRows] = useState<StockLossRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    stockLosses(from, to)
      .then((r) => live && (setRows(r), setError(null)))
      .catch((e) => live && (setError(errorText(e)), setRows([])));
    return () => {
      live = false;
    };
  }, [from, to]);

  if (rows === null) return <div className="mb-5 h-20 animate-pulse bg-slate-50" />;

  const total = rows.reduce((s, r) => s + r.loss, 0);
  const groups = REASONS.map((g) => ({ ...g, rows: rows.filter((r) => r.reason === g.key) })).filter((g) => g.rows.length);

  return (
    <section className="mb-5">
      <h2 className="mb-1 font-semibold">ของที่เอาออก (เงินที่หายไป)</h2>
      {error && <p className="mb-2 border-l-2 border-red-600 pl-3 text-sm text-red-700">โหลดไม่สำเร็จ: {error}</p>}
      {groups.length === 0 ? (
        <p className="text-sm text-slate-500">ไม่มีของเสีย ของหาย หรือของที่ใช้เอง ในช่วงนี้</p>
      ) : (
        <div className="rows -mx-4 divide-y divide-line text-sm">
          {groups.map((g) => {
            const sum = g.rows.reduce((s, r) => s + r.loss, 0);
            return (
              <details key={g.key} className="px-4 py-2">
                <summary className="flex cursor-pointer list-none items-baseline justify-between">
                  <span className="text-slate-600">
                    {g.label} <span className="text-xs text-slate-400">({g.rows.length} รายการ · กดดู)</span>
                  </span>
                  <span className={`font-semibold tabular-nums ${lossTone(sum)}`}>{lossText(sum)}</span>
                </summary>
                <ul className="mt-2 space-y-1 border-l-2 border-line pl-3">
                  {g.rows.map((r) => (
                    <li key={r.product_id} className="flex justify-between gap-2">
                      <span className="truncate">{r.name}</span>
                      <span className="shrink-0 tabular-nums text-slate-600">
                        {qty(r.quantity)} {UNIT_LABELS[r.unit]} · <span className={lossTone(r.loss)}>{lossText(r.loss)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            );
          })}
          <div className="flex justify-between px-4 py-2">
            <span className="text-slate-600">รวมเงินที่หายไป</span>
            <span className={`font-semibold tabular-nums ${lossTone(total)}`}>{lossText(total)}</span>
          </div>
          <div className="flex justify-between px-4 py-2">
            <span className="font-semibold">กำไรสุทธิ (กำไรขาย − เงินที่หายไป)</span>
            <span className={`text-base font-bold tabular-nums ${profitTone(profit - total)}`}>{baht(profit - total)}</span>
          </div>
        </div>
      )}
    </section>
  );
}
