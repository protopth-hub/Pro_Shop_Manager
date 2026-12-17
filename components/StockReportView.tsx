'use client';

import { useEffect, useMemo, useState } from 'react';
import { stockReport } from '@/lib/api';
import { UNIT_LABELS, baht, errorText, monthEnd, qty } from '@/lib/format';
import type { StockReportRow } from '@/types/database';

const COLS: { key: keyof StockReportRow; label: string }[] = [
  { key: 'opening', label: 'ต้นงวด' },
  { key: 'received', label: 'รับเข้า' },
  { key: 'sold', label: 'ขาย' },
  { key: 'removed', label: 'เอาออก' },
  { key: 'adjusted', label: 'ปรับ' },
  { key: 'transferred', label: 'โอน' },
  { key: 'closing', label: 'ปลายงวด' },
];

/** The month's stock report: opening, in, out and closing per product (a tab of the report page). */
export default function StockReportView({ month }: { month: string }) {
  const [loaded, setLoaded] = useState<{ key: string; rows: StockReportRow[]; error: string | null } | null>(null);
  const [onlyMoved, setOnlyMoved] = useState(true);

  useEffect(() => {
    let live = true;
    const k = month;
    stockReport(`${month}-01`, monthEnd(month), 'report')
      .then((data) => live && setLoaded({ key: k, rows: data, error: null }))
      .catch((e) => live && setLoaded({ key: k, rows: [], error: errorText(e) }));
    return () => {
      live = false;
    };
  }, [month]);
  const rows = loaded?.key === month ? loaded.rows : null;
  const error = loaded?.key === month ? loaded.error : null;

  const t = useMemo(() => {
    const r = rows ?? [];
    return {
      opening: r.reduce((s, x) => s + Math.max(0, x.opening) * x.cost_price, 0),
      closing: r.reduce((s, x) => s + Math.max(0, x.closing) * x.cost_price, 0),
      received: r.reduce((s, x) => s + x.received_value, 0),
    };
  }, [rows]);

  const shown = (rows ?? []).filter(
    (r) => !onlyMoved || r.received || r.sold || r.removed || r.adjusted || r.transferred
  );

  return (
    <div className="space-y-3 pt-3">
      {error && <p className="border-l-2 border-red-600 pl-3 text-sm text-red-700">โหลดรายงานไม่สำเร็จ: {error}</p>}
      {rows === null ? (
        <div className="h-64 animate-pulse bg-slate-50" />
      ) : (
        <>
          <dl className="-mx-4 divide-y divide-line border-b border-t border-line">
            <Stat label="มูลค่าสต็อกต้นเดือน" value={baht(t.opening)} />
            <Stat label="รับเข้า (ทุน)" value={`+${baht(t.received)}`} tone="text-brand" />
            <Stat label="มูลค่าสต็อกปลายเดือน" value={baht(t.closing)} strong />
          </dl>
          <p className="text-xs text-slate-500">
            มูลค่าต้นและปลายเดือนคิดจากราคาทุนปัจจุบัน · ของเสีย หาย ใช้เอง ดูเงินที่หายไปได้ที่แท็บรายวันและรายเดือน
          </p>

          <div className="flex items-center justify-between pt-2">
            <h2 className="font-semibold">เข้า-ออกรายสินค้า</h2>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={onlyMoved}
                onChange={(e) => setOnlyMoved(e.target.checked)}
                className="h-4 w-4 rounded-none accent-brand"
              />
              เฉพาะที่เคลื่อนไหว
            </label>
          </div>

          {shown.length === 0 ? (
            <p className="py-8 text-center text-slate-500">ไม่มีความเคลื่อนไหวในเดือนนี้</p>
          ) : (
            <ul className="rows -mx-4 divide-y divide-line">
              <li className="grid grid-cols-7 px-3 py-1.5 text-center text-[11px] font-semibold text-slate-500">
                {COLS.map((c) => (
                  <span key={c.key}>{c.label}</span>
                ))}
              </li>
              {shown.map((r, i) => (
                <li key={r.product_id}>
                  {(i === 0 || shown[i - 1].category !== r.category) && <p className="group-label px-3">{r.category}</p>}
                  <div className="px-3 py-2">
                    <p className="truncate text-sm font-medium">
                      {r.name}
                      <span className="ml-1 font-normal text-slate-400">
                        ({UNIT_LABELS[r.unit]}){r.is_active ? '' : ' · เลิกขาย'}
                      </span>
                    </p>
                    <div className="mt-0.5 grid grid-cols-7 text-center text-sm tabular-nums">
                      {COLS.map((c) => {
                        const v = Number(r[c.key]);
                        const tone =
                          c.key === 'received' && v
                            ? 'text-brand'
                            : (c.key === 'sold' || c.key === 'removed') && v
                              ? 'text-red-600'
                              : c.key === 'closing'
                                ? 'font-semibold'
                                : v
                                  ? ''
                                  : 'text-slate-300';
                        return (
                          <span key={c.key} className={tone}>
                            {(c.key === 'adjusted' || c.key === 'transferred') && v > 0 ? '+' : ''}
                            {qty(v)}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

function Stat({ label, value, tone = 'text-ink', strong }: { label: string; value: string; tone?: string; strong?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between px-4 py-2.5 ${strong ? 'font-bold' : ''}`}>
      <dt className={strong ? '' : 'text-slate-600'}>{label}</dt>
      <dd className={`tabular-nums ${strong ? 'text-lg' : 'font-semibold'} ${tone}`}>{value}</dd>
    </div>
  );
}
