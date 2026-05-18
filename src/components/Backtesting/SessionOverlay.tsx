import React, { useEffect, useState, useCallback } from 'react';
import { Candle } from '../../types';
import { SessionIndicatorOptions, DEFAULT_SESSIONS } from '../../lib/sessionIndicator';

interface SessionOverlayProps {
  chart: any;
  series: any;
  candles: Candle[];
  options: SessionIndicatorOptions;
  timeframe: string;
}

interface SessionWindow {
  name: string;
  high: number;
  low: number;
  startTime: any;
  endTime: any;
  color: string;
}

export default function SessionOverlay({
  chart,
  series,
  candles,
  options,
  timeframe
}: SessionOverlayProps) {
  const [windows, setWindows] = useState<SessionWindow[]>([]);
  const [coords, setCoords] = useState<any[]>([]);

  const isIntraday = timeframe.toUpperCase().includes('M') || timeframe.toUpperCase().includes('H');

  const updateWindows = useCallback(() => {
    if (!candles.length || !isIntraday) {
      setWindows([]);
      return;
    }

    const sessions = options.sessions || DEFAULT_SESSIONS;
    const allWindows: SessionWindow[] = [];

    sessions.forEach(session => {
      if (!session.enabled) return;
      
      let current: Candle[] = [];
      const inSession = (c: Candle): boolean => {
        const d = typeof c.time === 'string' ? new Date(c.time) : new Date((c.time as number) * 1000);
        const h = (d.getUTCHours() + (options.utcOffset || 0) + 24) % 24;
        
        if (session.endHour! <= 24) {
          return h >= session.startHour! && h < session.endHour!;
        } else {
          return h >= session.startHour! || h < session.endHour! - 24;
        }
      };

      candles.forEach(c => {
        if (inSession(c)) {
          current.push(c);
        } else if (current.length > 0) {
          allWindows.push({
            name: session.name!,
            high: Math.max(...current.map(x => x.high)),
            low: Math.min(...current.map(x => x.low)),
            startTime: current[0].time,
            endTime: current[current.length - 1].time,
            color: session.color!
          });
          current = [];
        }
      });

      if (current.length > 0) {
        allWindows.push({
          name: session.name!,
          high: Math.max(...current.map(x => x.high)),
          low: Math.min(...current.map(x => x.low)),
          startTime: current[0].time,
          endTime: current[current.length - 1].time,
          color: session.color!
        });
      }
    });

    setWindows(allWindows);
  }, [candles, options, isIntraday]);

  const updateCoords = useCallback(() => {
    if (!chart || !series || !windows.length) {
      setCoords([]);
      return;
    }

    const nextCoords = windows.map(win => {
      const topY = series.priceToCoordinate(win.high);
      const botY = series.priceToCoordinate(win.low);
      const leftX = chart.timeScale().timeToCoordinate(win.startTime);
      const rightX = chart.timeScale().timeToCoordinate(win.endTime);

      if (topY === null || botY === null || leftX === null || rightX === null) return null;

      return {
        ...win,
        top: topY,
        height: botY - topY,
        left: leftX,
        width: rightX - leftX
      };
    }).filter(Boolean);

    setCoords(nextCoords);
  }, [chart, series, windows]);

  useEffect(() => {
    updateWindows();
  }, [updateWindows]);

  useEffect(() => {
    updateCoords();
    const handler = () => requestAnimationFrame(updateCoords);
    chart.timeScale().subscribeVisibleLogicalRangeChange(handler);
    return () => chart.timeScale().unsubscribeVisibleLogicalRangeChange(handler);
  }, [updateCoords]);

  if (!isIntraday || !coords.length) return null;

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      {coords.map((c, i) => (
        <div
          key={`${c.name}-${i}`}
          style={{
            position: 'absolute',
            top: c.top,
            left: c.left,
            width: Math.max(c.width, 0),
            height: Math.max(c.height, 0),
            background: hexToRgba(c.color, 0.10),
            borderTop: `1px solid ${hexToRgba(c.color, 0.7)}`,
            borderBottom: `1px solid ${hexToRgba(c.color, 0.7)}`,
            overflow: 'hidden',
            pointerEvents: 'none',
          }}
        >
          <span 
            className="absolute left-1 top-1 text-[8px] font-black uppercase tracking-widest px-1 py-0.5 rounded"
            style={{ 
              color: c.color, 
              background: hexToRgba(c.color, 0.2),
              whiteSpace: 'nowrap'
            }}
          >
            {c.name}
          </span>
          {/* Extension Dotted Lines */}
          <div 
            style={{
              position: 'absolute',
              top: 0,
              left: c.width,
              width: 1000,
              height: 1,
              borderTop: `1px dotted ${hexToRgba(c.color, 0.4)}`
            }}
          />
          <div 
            style={{
              position: 'absolute',
              top: c.height,
              left: c.width,
              width: 1000,
              height: 1,
              borderTop: `1px dotted ${hexToRgba(c.color, 0.4)}`
            }}
          />
        </div>
      ))}
    </div>
  );
}

function hexToRgba(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}
