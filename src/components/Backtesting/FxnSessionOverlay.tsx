import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Candle } from '../../types';
import {
  computeFxnSessionData,
  FxnSessionRangeOptions,
  FXN_DEFAULT_OPTIONS,
} from '../../lib/fxnSessionRange';
import { pointToUnix } from '../../lib/drawingUtils';
import type { Time } from 'lightweight-charts';

interface FxnSessionOverlayProps {
  chart: any;
  series: any;
  candles: Candle[];
  symbol: string;
  timeframe: string;
  options?: FxnSessionRangeOptions;
}

function toChartTime(unix: number, candles: Candle[]): Time {
  if (!candles.length) return unix as Time;
  const sample = candles[0].time;
  if (typeof sample === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(sample)) {
    return new Date(unix * 1000).toISOString().slice(0, 10) as Time;
  }
  return unix as Time;
}

export default function FxnSessionOverlay({
  chart,
  series,
  candles,
  symbol,
  timeframe,
  options = {},
}: FxnSessionOverlayProps) {
  const [coords, setCoords] = useState<
    Array<{
      type: 'box' | 'hline';
      left: number;
      right: number;
      top: number;
      bottom: number;
      color: string;
      fill?: string;
      label?: string;
      dashed?: boolean;
    }>
  >([]);

  const isIntraday = useMemo(
    () => /M|H/i.test(timeframe) && !/D|W/i.test(timeframe),
    [timeframe]
  );

  const data = useMemo(() => {
    if (!isIntraday || candles.length < 2) return null;
    return computeFxnSessionData(candles, symbol, { ...FXN_DEFAULT_OPTIONS, ...options });
  }, [candles, symbol, options, isIntraday]);

  const timeToX = useCallback(
    (unix: number) => {
      if (!chart || !candles.length) return null;
      const ts = chart.timeScale();
      const t = toChartTime(unix, candles);
      let x = ts.timeToCoordinate(t);
      if (x !== null && x !== undefined) return x;

      const target = unix;
      const times = candles.map((c) => pointToUnix(c.time));
      let low = 0;
      let high = times.length - 1;
      let nearest = 0;
      while (low <= high) {
        const mid = Math.floor((low + high) / 2);
        if (times[mid] <= target) {
          nearest = mid;
          low = mid + 1;
        } else {
          high = mid - 1;
        }
      }
      const t0 = times[nearest];
      const t1 = times[Math.min(nearest + 1, times.length - 1)] || t0;
      const barSec = Math.max(60, t1 - t0 || 60);
      const logical = nearest + (target - t0) / barSec;
      x = ts.logicalToCoordinate(logical as any);
      return x ?? null;
    },
    [chart, candles]
  );

  const updateCoords = useCallback(() => {
    if (!chart || !series || !data) {
      setCoords([]);
      return;
    }

    const items: typeof coords = [];

    data.sessions.forEach((s) => {
      const x0 = timeToX(s.startTime);
      const xEnd = timeToX(s.endTime);
      const xExtend = timeToX(s.extendUntilTime);
      const yH = series.priceToCoordinate(s.high);
      const yL = series.priceToCoordinate(s.low);
      if (x0 == null || xEnd == null || yH == null || yL == null) return;

      const left = Math.min(x0, xEnd);
      const right = Math.max(x0, xEnd);
      const lineRight = xExtend == null ? right : Math.max(right, xExtend);
      const top = Math.min(yH, yL);
      const bottom = Math.max(yH, yL);

      items.push({
        type: 'box',
        left,
        right,
        top,
        bottom,
        color: s.color,
        fill: `${s.color}33`,
        label: s.label,
      });

      [s.high, s.low, s.mid].forEach((price, i) => {
        const y = series.priceToCoordinate(price);
        if (y == null) return;
        items.push({
          type: 'hline',
          left,
          right: lineRight,
          top: y,
          bottom: y,
          color: i === 2 ? '#f97316' : s.color,
          dashed: true,
        });
      });
    });

    data.levels.forEach((lv) => {
      const x0 = timeToX(lv.startTime);
      const x1 = timeToX(lv.endTime);
      const y = series.priceToCoordinate(lv.price);
      if (x0 == null || x1 == null || y == null) return;
      items.push({
        type: 'hline',
        left: Math.min(x0, x1),
        right: Math.max(x0, x1),
        top: y,
        bottom: y,
        color: lv.color,
        dashed: lv.style !== 'solid',
        label: lv.label,
      });
    });

    setCoords(items);
  }, [chart, series, data, timeToX]);

  useEffect(() => {
    updateCoords();
    const handler = () => requestAnimationFrame(updateCoords);
    chart?.timeScale?.()?.subscribeVisibleLogicalRangeChange?.(handler);
    window.addEventListener('resize', handler);
    return () => {
      chart?.timeScale?.()?.unsubscribeVisibleLogicalRangeChange?.(handler);
      window.removeEventListener('resize', handler);
    };
  }, [updateCoords, chart, candles]);

  if (!isIntraday) {
    return (
      <div className="absolute top-14 left-2 z-20 px-2 py-1 rounded bg-amber-500/10 border border-amber-500/30 text-[9px] font-black text-amber-400 uppercase">
        Session range: intraday TFs only
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="absolute inset-0 z-20 pointer-events-none overflow-hidden">
      {coords.length === 0 && (
        <div className="absolute top-14 left-2 px-2 py-1 rounded-lg bg-black/70 border border-white/10 text-[9px] font-black text-white/40 uppercase">
          Scanning sessions…
        </div>
      )}
      {coords.map((c, i) => {
        if (c.type === 'box') {
          return (
            <div
              key={`box-${i}`}
              className="absolute border-2"
              style={{
                left: c.left,
                width: Math.max(4, c.right - c.left),
                top: c.top,
                height: Math.max(4, c.bottom - c.top),
                borderColor: c.color,
                backgroundColor: c.fill,
                boxShadow: `0 0 12px ${c.color}22`,
              }}
            >
              {c.label && (
                <span
                  className="absolute left-1 bottom-0.5 text-[9px] font-black uppercase px-1 rounded bg-black/50"
                  style={{ color: c.color }}
                >
                  {c.label}
                </span>
              )}
            </div>
          );
        }
        return (
          <div
            key={`line-${i}`}
            className="absolute"
            style={{ left: c.left, width: Math.max(4, c.right - c.left), top: c.top - 1 }}
          >
            <div
              style={{
                height: 2,
                background: c.dashed
                  ? `repeating-linear-gradient(90deg, ${c.color} 0, ${c.color} 6px, transparent 6px, transparent 10px)`
                  : c.color,
                opacity: 0.9,
              }}
            />
            {c.label && (
              <span className="absolute -top-3 left-0 text-[8px] font-black uppercase" style={{ color: c.color }}>
                {c.label}
              </span>
            )}
          </div>
        );
      })}
      {data.adr != null && (
        <div className="absolute top-14 right-2 px-2 py-1 rounded-lg bg-black/70 border border-white/10 text-[9px] font-black text-white/60 uppercase tracking-widest">
          ADR {toPipsLabel(data.adr, symbol)}
        </div>
      )}
    </div>
  );
}

function toPipsLabel(range: number, symbol: string): string {
  const mt = symbol.toUpperCase().includes('XAU') ? 0.1 : 0.00001;
  return `${Math.round(range / mt / 10)} pips`;
}
