import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Candle } from '../../types';
import { SessionIndicatorOptions, DEFAULT_SESSIONS } from '../../lib/sessionIndicator';
import { type Time } from 'lightweight-charts';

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

const toUnixSeconds = (time: any): number | null => {
  if (typeof time === 'number' && Number.isFinite(time)) return time > 100000000000 ? Math.floor(time / 1000) : Math.floor(time);
  if (typeof time === 'string' && /^-?\d+(\.\d+)?$/.test(time)) return Math.floor(Number(time));
  const date = new Date(time);
  return Number.isNaN(date.getTime()) ? null : Math.floor(date.getTime() / 1000);
};

const normalizeSessionHour = (hour = 0) => {
  const normalized = ((hour % 24) + 24) % 24;
  return Math.floor(normalized);
};

// Calculate actual UTC hour accounting for offset
const getSessionHour = (timestamp: number, utcOffsetHours: number = 0): number => {
  const date = new Date(timestamp * 1000);
  const utcHour = date.getUTCHours();
  // Apply offset (positive offset means east of UTC)
  const offsetMinutes = Math.round((utcOffsetHours % 1) * 60);
  const offsetHours = Math.floor(utcOffsetHours);
  const adjusted = date.getUTCHours() + offsetHours;
  
  // If there are fractional hours, add minutes
  if (offsetMinutes !== 0) {
    date.setUTCMinutes(date.getUTCMinutes() + offsetMinutes);
  }
  
  return ((adjusted % 24) + 24) % 24;
};

export default function SessionOverlay({
  chart,
  series,
  candles,
  options,
  timeframe
}: SessionOverlayProps) {
  const [windows, setWindows] = useState<SessionWindow[]>([]);
  const [coords, setCoords] = useState<any[]>([]);

  const isIntraday = useMemo(() => 
    timeframe.toUpperCase().includes('M') || timeframe.toUpperCase().includes('H')
  , [timeframe]);

  const updateWindows = useCallback(() => {
    if (!candles.length || !isIntraday) {
      setWindows([]);
      return;
    }

    const sessions = options.sessions || DEFAULT_SESSIONS;
    const allWindows: SessionWindow[] = [];
    const utcOffset = options.utcOffset || 0;

    sessions.forEach(session => {
      if (!session.enabled) return;
      
      let current: Candle[] = [];
      
      const isInSessionTime = (timestamp: number): boolean => {
        const hour = getSessionHour(timestamp, utcOffset);
        const startHour = normalizeSessionHour(session.startHour);
        const endHour = normalizeSessionHour(Number(session.endHour ?? 0));
        const rawEnd = Number(session.endHour ?? 0);
        
        // Handle sessions that wrap midnight (e.g., Sydney 21:00-30:00 = 21:00 to 06:00 next day)
        if (rawEnd > 24) {
          const wrappedEnd = rawEnd - 24;
          return hour >= startHour || hour < wrappedEnd;
        }
        
        // Normal session that doesn't wrap
        if (startHour <= endHour) {
          return hour >= startHour && hour < endHour;
        }
        
        // Edge case where start > end (shouldn't normally happen)
        return hour >= startHour || hour < endHour;
      };

      candles.forEach(c => {
        const unix = toUnixSeconds(c.time);
        if (unix === null) return;
        
        const inSession = isInSessionTime(unix);
        
        if (inSession) {
          current.push(c);
        } else if (current.length > 0) {
          // Session ended - flush window
          const high = Math.max(...current.map(x => Number(x.high)));
          const low = Math.min(...current.map(x => Number(x.low)));
          
          allWindows.push({
            name: session.name!,
            high,
            low,
            startTime: current[0].time,
            endTime: current[current.length - 1].time,
            color: session.color!
          });
          current = [];
        }
      });

      // Flush last window if session is still active at end of candles
      if (current.length > 0) {
        const high = Math.max(...current.map(x => Number(x.high)));
        const low = Math.min(...current.map(x => Number(x.low)));
        
        allWindows.push({
          name: session.name!,
          high,
          low,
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
      
      const startUnix = toUnixSeconds(win.startTime) as Time;
      const endUnix = toUnixSeconds(win.endTime) as Time;
      
      const leftX = chart.timeScale().timeToCoordinate(startUnix);
      const rightX = chart.timeScale().timeToCoordinate(endUnix);

      // If both are null, it's totally offscreen
      if (leftX === null && rightX === null) return null;

      // Handle partial visibility
      const finalLeft = leftX !== null ? leftX : -100;
      const finalRight = rightX !== null ? rightX : chart.timeScale().width() + 100;

      if (topY === null || botY === null) return null;

      return {
        ...win,
        top: topY,
        height: Math.max(botY - topY, 2), // Ensure minimum height
        left: finalLeft,
        width: Math.max(finalRight - finalLeft, 0)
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
  }, [updateCoords, chart]);

  if (!isIntraday || !coords.length) return null;

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden" style={{ zIndex: 0 }}>
      {coords.map((c, i) => (
        <React.Fragment key={`${c.name}-${i}`}>
          {/* Main Session Box */}
          <div
            style={{
              position: 'absolute',
              top: c.top,
              left: c.left,
              width: Math.max(c.width, 0),
              height: Math.max(c.height, 0),
              background: hexToRgba(c.color, 0.12),
              border: `2px solid ${hexToRgba(c.color, 0.4)}`,
              borderRadius: '2px',
              overflow: 'hidden',
              pointerEvents: 'none',
              backdropFilter: 'blur(0.5px)',
              transition: 'opacity 0.15s',
              boxShadow: `0 0 20px ${hexToRgba(c.color, 0.08)}`,
            }}
          >
            {options.showRangeLabel !== false && (
              <span
                className="absolute left-2 top-2 text-[8px] font-black uppercase tracking-[0.2em] px-2 py-0.5 rounded shadow-lg"
                style={{
                  color: 'white',
                  background: hexToRgba(c.color, 0.75),
                  whiteSpace: 'nowrap',
                  border: `1px solid ${hexToRgba(c.color, 0.9)}`
                }}
              >
                {c.name}
              </span>
            )}
          </div>

          {/* High/Low Extension Lines */}
          <div
            style={{
              position: 'absolute',
              top: c.top,
              left: c.left + c.width,
              width: '4000px',
              height: 0,
              borderTop: `1px dotted ${hexToRgba(c.color, 0.5)}`,
              zIndex: -1
            }}
          />
          <div
            style={{
              position: 'absolute',
              top: c.top + c.height,
              left: c.left + c.width,
              width: '4000px',
              height: 0,
              borderTop: `1px dotted ${hexToRgba(c.color, 0.5)}`,
              zIndex: -1
            }}
          />
        </React.Fragment>
      ))}
    </div>
  );
}

function hexToRgba(hex: string, alpha: number): string {
  try {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r},${g},${b},${alpha})`;
  } catch {
    return `rgba(100, 150, 200, ${alpha})`;
  }
}
