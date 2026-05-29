import React, { useState, useEffect, useRef } from 'react';
import { IChartApi } from 'lightweight-charts';

interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

interface SessionConfig {
  name: string;
  start: number;
  end: number;
  color: string;
  border: string;
}

interface SessionBoxOverlayProps {
  chart: IChartApi | null;
  sessions: SessionConfig[];
  candles: Candle[];
}

interface Box {
  sess: SessionConfig;
  x: number;
  y: number;
  w: number;
  h: number;
}

export function SessionBoxOverlay({ chart, sessions, candles }: SessionBoxOverlayProps) {
  const [boxes, setBoxes] = useState<Box[]>([]);

  const SESSION_CONFIG: SessionConfig[] = [
    {
      name: 'Asia Session',
      start: 0,
      end: 9,
      color: 'rgba(120,100,40,0.25)',
      border: 'rgba(160,140,60,0.4)',
    },
    {
      name: 'London Session',
      start: 7,
      end: 16,
      color: 'rgba(30,60,120,0.25)',
      border: 'rgba(50,100,200,0.4)',
    },
    {
      name: 'New York Session',
      start: 12,
      end: 21,
      color: 'rgba(120,30,30,0.25)',
      border: 'rgba(200,60,60,0.4)',
    },
    {
      name: 'Sydney Session',
      start: 21,
      end: 30,
      color: 'rgba(30,80,60,0.25)',
      border: 'rgba(50,150,100,0.4)',
    },
  ];

  function recalc() {
    if (!chart || candles.length === 0) return;
    const ps = chart.priceScale('right');
    const ts = chart.timeScale();
    const newBoxes: Box[] = [];

    SESSION_CONFIG.forEach((sess) => {
      let winStart: number | null = null;
      let winEnd: number | null = null;
      let winHigh = -Infinity;
      let winLow = Infinity;

      candles.forEach((c) => {
        const h = new Date(c.time * 1000).getUTCHours();
        const inSession =
          sess.end <= 24 ? h >= sess.start && h < sess.end : h >= sess.start || h < sess.end - 24;

        if (inSession) {
          if (!winStart) winStart = c.time;
          winEnd = c.time + 60;
          if (c.high > winHigh) winHigh = c.high;
          if (c.low < winLow) winLow = c.low;
        } else if (winStart) {
          const x1 = ts.timeToCoordinate(winStart);
          const x2 = ts.timeToCoordinate(winEnd!);
          const y1 = ps.priceToCoordinate(winHigh);
          const y2 = ps.priceToCoordinate(winLow);

          if (x1 !== null && x2 !== null && y1 !== null && y2 !== null) {
            newBoxes.push({
              sess,
              x: Math.min(x1, x2),
              y: Math.min(y1, y2),
              w: Math.abs(x2 - x1),
              h: Math.abs(y2 - y1),
            });
          }

          winStart = null;
          winEnd = null;
          winHigh = -Infinity;
          winLow = Infinity;
        }
      });
    });

    setBoxes(newBoxes);
  }

  useEffect(() => {
    if (!chart) return;
    recalc();
    const unsub1 = chart.timeScale().subscribeVisibleTimeRangeChange(() => recalc());
    const unsub2 = chart.subscribeCrosshairMove(() => recalc());
    return () => {
      unsub1?.();
      unsub2?.();
    };
  }, [chart, candles]);

  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden', zIndex: 2 }}>
      {boxes.map((b, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: b.x,
            top: b.y,
            width: Math.max(0, b.w),
            height: Math.max(0, b.h),
            background: b.sess.color,
            borderLeft: `1px solid ${b.sess.border}`,
            borderRight: `1px solid ${b.sess.border}`,
            overflow: 'hidden',
          }}
        >
          <span
            style={{
              position: 'absolute',
              bottom: 4,
              left: '50%',
              transform: 'translateX(-50%) rotate(-90deg)',
              transformOrigin: 'center center',
              color: b.sess.border,
              fontSize: 10,
              fontWeight: 600,
              letterSpacing: 1,
              whiteSpace: 'nowrap',
              textTransform: 'uppercase',
              pointerEvents: 'none',
            }}
          >
            {b.sess.name}
          </span>
        </div>
      ))}
    </div>
  );
}
