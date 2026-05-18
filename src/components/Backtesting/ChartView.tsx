import { useEffect, useMemo, useRef, useState } from 'react';
import { createChart, CandlestickSeries, ColorType, type Time, type IChartApi, type ISeriesApi, type CandlestickData, type LineData } from 'lightweight-charts';
import { AlertCircle, ArrowUpCircle, ArrowDownCircle, X } from 'lucide-react';
import { cn, formatCurrency } from '../../lib/utils';

interface ChartViewProps {
  data: any[];
  equityCurve?: any[];
  indicators?: { id: string; type: string; data: any[]; color: string }[];
  drawings?: { id: string; type: string; points: any[]; style?: any; text?: string }[];
  markers?: any[];
  height?: number | string;
  activeDrawingTool?: string | null;
  pendingDrawingPoints?: any[];
  onChartPointClick?: (point: { time: any; price: number, direction?: 'BUY' | 'SELL' }) => void;
  onChartReady?: (ready: boolean) => void;
  onChartInstance?: (chart: any | null, series: any | null, container: HTMLElement | null) => void;
  onChartError?: (message: string) => void;
  selectedDrawingId?: string | null;
  onSelectDrawing?: (id: string | null, position: { x: number, y: number } | null) => void;
  onUpdateDrawingPoints?: (id: string, points: any[]) => void;
  activeTrades?: any[];
  onCloseTrade?: (tradeId: string) => void;
  onUpdateTrade?: (tradeId: string, updates: { take_profit?: number | null; stop_loss?: number | null }) => void;
}

const isBusinessDayString = (time: unknown) => (
  typeof time === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(time)
);

const normalizeChartTime = (time: any, useBusinessDay: boolean): Time | null => {
  if (time === undefined || time === null || time === '') return null;
  
  if (useBusinessDay) {
    if (isBusinessDayString(time)) return time as Time;
    const date = new Date(time);
    if (Number.isNaN(date.getTime())) return null;
    return date.toISOString().slice(0, 10) as Time;
  }

  // Enforce Unix Seconds for Intraday
  if (typeof time === 'string' && /^-?\d+(\.\d+)?$/.test(time)) {
    const num = Number(time);
    if (Number.isFinite(num)) time = num;
  }
  
  if (typeof time === 'number' && Number.isFinite(time)) {
    return (time > 100000000000 ? Math.floor(time / 1000) : Math.floor(time)) as Time;
  }

  const date = new Date(time);
  if (Number.isNaN(date.getTime())) return null;
  return Math.floor(date.getTime() / 1000) as Time;
};

export default function ChartView({
  data,
  equityCurve,
  indicators,
  drawings = [],
  markers = [],
  height = 'calc(100vh - 180px)',
  activeDrawingTool,
  pendingDrawingPoints = [],
  onChartPointClick,
  onChartReady,
  onChartInstance,
  onChartError,
  selectedDrawingId,
  onSelectDrawing,
  onUpdateDrawingPoints,
  activeTrades = [],
  onCloseTrade,
  onUpdateTrade
}: ChartViewProps) {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<any>(null);
  const [renderedDrawings, setRenderedDrawings] = useState<any[]>([]);
  const [renderedTrades, setRenderedTrades] = useState<any[]>([]);
  const [dragHandle, setDragHandle] = useState<{ drawingId: string; pointIndex: number } | null>(null);
  const [tradeDragHandle, setTradeDragHandle] = useState<{ tradeId: string; type: 'tp' | 'sl' } | null>(null);
  const activeDrawingToolRef = useRef<string | null>(null);
  const onChartPointClickRef = useRef<typeof onChartPointClick>(onChartPointClick);
  const onSelectDrawingRef = useRef<typeof onSelectDrawing>(onSelectDrawing);
  const onUpdateDrawingPointsRef = useRef<typeof onUpdateDrawingPoints>(onUpdateDrawingPoints);
  const onUpdateTradeRef = useRef<typeof onUpdateTrade>(onUpdateTrade);
  const renderedDrawingsRef = useRef<any[]>([]);

  useEffect(() => {
    activeDrawingToolRef.current = activeDrawingTool ?? null;
  }, [activeDrawingTool]);
  useEffect(() => {
    onChartPointClickRef.current = onChartPointClick;
  }, [onChartPointClick]);
  useEffect(() => {
    onSelectDrawingRef.current = onSelectDrawing;
  }, [onSelectDrawing]);
  useEffect(() => {
    onUpdateDrawingPointsRef.current = onUpdateDrawingPoints;
  }, [onUpdateDrawingPoints]);
  useEffect(() => {
    onUpdateTradeRef.current = onUpdateTrade;
  }, [onUpdateTrade]);
  useEffect(() => {
    renderedDrawingsRef.current = renderedDrawings;
  }, [renderedDrawings]);

  const useBusinessDayTime = useMemo(
    () => data?.some(candle => isBusinessDayString(candle.time)) ?? false,
    [data]
  );

  const formattedData = useMemo(() => {
    if (!data || data.length === 0) return [];
    
    const mapped = data
      .map((candle: any) => ({
        time: normalizeChartTime(candle.time, useBusinessDayTime),
        open: Number(candle.open),
        high: Number(candle.high),
        low: Number(candle.low),
        close: Number(candle.close),
      }))
      .filter((c: any) => c.time !== null) as CandlestickData[];

    // Strict sort and deduplicate
    const sorted = [...mapped].sort((a, b) => (a.time as number) - (b.time as number));
    const deduped = sorted.filter((c, i) => 
      i === 0 || (c.time as number) !== (sorted[i-1].time as number)
    );

    return deduped;
  }, [data, useBusinessDayTime]);

  const latestDataRef = useRef(formattedData);
  useEffect(() => {
    latestDataRef.current = formattedData;
  }, [formattedData]);

  const averageBarSeconds = useMemo(() => {
    const numeric = formattedData
      .map(c => typeof c.time === 'number' ? Number(c.time) : null)
      .filter((time): time is number => time !== null);
    if (numeric.length < 2) return 60;
    const diffs = numeric.slice(1).map((time, i) => time - numeric[i]).filter(diff => diff > 0);
    return diffs.length
      ? Math.max(1, Math.round(diffs.reduce((sum, diff) => sum + diff, 0) / diffs.length))
      : 60;
  }, [formattedData]);

  // Initialization
  useEffect(() => {
    if (!chartContainerRef.current) return;

    const chart = createChart(chartContainerRef.current, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: '#050505' },
        textColor: '#d4d4d8',
        fontSize: 12,
        fontFamily: 'Inter, ui-sans-serif, system-ui'
      },
      grid: {
        vertLines: { color: 'rgba(255, 255, 255, 0.08)' },
        horzLines: { color: 'rgba(255, 255, 255, 0.08)' }
      },
      timeScale: {
        borderColor: 'rgba(255, 255, 255, 0.12)',
        timeVisible: true,
        secondsVisible: true,
        rightOffset: 14,
        barSpacing: 10,
        minBarSpacing: 1,
        fixRightEdge: false,
        lockVisibleTimeRangeOnResize: false,
      },
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: true,
      },
      handleScale: {
        axisPressedMouseMove: true,
        mouseWheel: true,
        pinch: true,
      },
      rightPriceScale: {
        borderColor: 'rgba(255, 255, 255, 0.12)',
        scaleMargins: { top: 0.15, bottom: 0.15 },
        autoScale: true,
      },
      crosshair: {
        mode: 1,
        vertLine: { color: '#71717a', labelBackgroundColor: '#18181b' },
        horzLine: { color: '#71717a', labelBackgroundColor: '#18181b' }
      },
    });

    const series = chart.addSeries(CandlestickSeries, {
      upColor: '#00b3a4',
      downColor: '#ff4d4d',
      borderVisible: false,
      wickUpColor: '#00e5cf',
      wickDownColor: '#ff6b6b',
    }) as any;

    chartRef.current = chart;
    seriesRef.current = series;
    
    // Set initial data if available
    if (formattedData.length > 0) {
      series.setData(formattedData);
      requestAnimationFrame(() => {
        chart.timeScale().fitContent();
      });
    }

    // Set initial markers
    if (markers && markers.length > 0 && typeof series?.setMarkers === 'function') {
      const sortedMarkers = [...markers].sort((a, b) => {
        const ta = typeof a.time === 'number' ? a.time : new Date(a.time).getTime() / 1000;
        const tb = typeof b.time === 'number' ? b.time : new Date(b.time).getTime() / 1000;
        return ta - tb;
      });
      series.setMarkers(sortedMarkers);
    }

    onChartReady?.(true);
    onChartInstance?.(chart, series, chartContainerRef.current);

    chart.subscribeClick((param) => {
      if (!param.point) return;
      const tool = activeDrawingToolRef.current;

      if (tool && tool !== 'cursor') {
        const price = series.coordinateToPrice(param.point.y);
        let time = param.time;

        const currentData = latestDataRef.current;
        if (!time && currentData.length > 0) {
          const lastIdx = currentData.length - 1;
          const lastT = typeof currentData[lastIdx].time === 'number'
            ? (currentData[lastIdx].time as number)
            : Math.floor(new Date(currentData[lastIdx].time as string).getTime() / 1000);

          const logical = chart.timeScale().coordinateToLogical(param.point.x);
          if (logical !== null) {
            time = (lastT + Math.round(logical - lastIdx) * averageBarSeconds) as Time;
          }
        }

        if (price !== null && time !== undefined) {
          onChartPointClickRef.current?.({ time, price });
        }
      } else {
        const rect = chartContainerRef.current?.getBoundingClientRect();
        if (!rect) return;
        const x = param.point.x;
        const y = param.point.y;

        const hit = renderedDrawingsRef.current.find(d => {
          if (!d.screenPoints || d.screenPoints.length === 0) return false;
          if (d.type === 'Horizontal Line') return Math.abs(d.screenPoints[0].y - y) < 15;
          if (d.type === 'Trend Line' && d.screenPoints.length >= 2) {
            const p0 = d.screenPoints[0];
            const p1 = d.screenPoints[1];
            const dist = Math.abs((p1.y - p0.y) * x - (p1.x - p0.x) * y + p1.x * p0.y - p1.y * p0.x) / Math.sqrt((p1.y - p0.y) ** 2 + (p1.x - p0.x) ** 2);
            return dist < 15;
          }
          if (d.type === 'Rectangle' && d.screenPoints.length >= 2) {
            const p0 = d.screenPoints[0];
            const p1 = d.screenPoints[1];
            return x >= Math.min(p0.x, p1.x) - 8 &&
              x <= Math.max(p0.x, p1.x) + 8 &&
              y >= Math.min(p0.y, p1.y) - 8 &&
              y <= Math.max(p0.y, p1.y) + 8;
          }
          return false;
        });
        onSelectDrawingRef.current?.(hit?.id || null, hit ? { x: x + rect.left, y: y + rect.top } : null);
      }
    });

    return () => {
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, []);

  // Update Data on Changes
  useEffect(() => {
    const series = seriesRef.current;
    const chart = chartRef.current;
    if (!series || !chart || formattedData.length === 0) return;

    // PERFORMANCE OPTIMIZATION:
    // If we are just appending a single candle (playback), use update() instead of setData()
    // This prevents the chart from flickering and keeps the user's scroll position.
    const currentSeriesData = series.data();
    const currentSeriesLength = currentSeriesData.length;
    const lastDataTime = currentSeriesLength > 0 
      ? (currentSeriesData[currentSeriesLength - 1].time as number) 
      : null;
    
    const newLastTime = formattedData[formattedData.length - 1].time as number;

    if (lastDataTime !== null && newLastTime > lastDataTime && formattedData.length === currentSeriesLength + 1) {
      series.update(formattedData[formattedData.length - 1]);
    } else {
      series.setData(formattedData);
      requestAnimationFrame(() => {
        chart.timeScale().fitContent();
      });
    }
  }, [formattedData]);

  const coordinateToTime = (x: number) => {
    const chart = chartRef.current;
    if (!chart || formattedData.length === 0) return null;
    const ts = chart.timeScale();
    const directTime = (ts as any).coordinateToTime?.(x);
    if (directTime !== undefined && directTime !== null) return directTime;
    const logical = ts.coordinateToLogical(x);
    if (logical === null) return null;
    const firstTime = formattedData[0].time;
    if (typeof firstTime !== 'number') return firstTime;
    return Math.floor(Number(firstTime) + Number(logical) * averageBarSeconds);
  };

  const handleSvgPointerMove = (event: any) => {
    if (!chartContainerRef.current || !seriesRef.current) return;
    const rect = chartContainerRef.current.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const price = seriesRef.current.coordinateToPrice(y);
    const time = coordinateToTime(x);
    if (price === null) return;

    if (dragHandle) {
      const drawing = drawings.find(d => d.id === dragHandle.drawingId);
      if (!drawing || time === null) return;
      const nextPoints = [...drawing.points];
      const existing = nextPoints[dragHandle.pointIndex] || {};
      nextPoints[dragHandle.pointIndex] = {
        time: drawing.type === 'Horizontal Line' ? existing.time : time,
        price,
      };
      onUpdateDrawingPointsRef.current?.(dragHandle.drawingId, nextPoints);
      return;
    }

    if (tradeDragHandle) {
      onUpdateTradeRef.current?.(tradeDragHandle.tradeId, {
        [tradeDragHandle.type === 'tp' ? 'take_profit' : 'stop_loss']: Number(price.toFixed(5)),
      });
      return;
    }
  };

  const handleSvgPointerUp = () => {
    setDragHandle(null);
    setTradeDragHandle(null);
  };

  // Update Markers
  useEffect(() => {
    if (seriesRef.current && markers && typeof seriesRef.current.setMarkers === 'function') {
      const sortedMarkers = [...markers].sort((a, b) => {
        const ta = typeof a.time === 'number' ? a.time : new Date(a.time).getTime() / 1000;
        const tb = typeof b.time === 'number' ? b.time : new Date(b.time).getTime() / 1000;
        return ta - tb;
      });
      seriesRef.current.setMarkers(sortedMarkers);
    }
  }, [markers]);

  const updateAllOverlays = () => {
    const chart = chartRef.current;
    const series = seriesRef.current;
    if (!chart || !series || formattedData.length === 0) return;

    const toScreen = (p: any) => {
      const y = series.priceToCoordinate(p.price);
      if (y === null) return null;
      const ts = chart.timeScale();
      let x = ts.timeToCoordinate(p.time);
      if (x === null && formattedData.length > 0) {
        const lastIdx = formattedData.length - 1;
        const lastT = typeof formattedData[lastIdx].time === 'number'
          ? (formattedData[lastIdx].time as number)
          : Math.floor(new Date(formattedData[lastIdx].time as string).getTime() / 1000);

        const timeDiff = (p.time - lastT);
        const logical = lastIdx + (timeDiff / averageBarSeconds);
        x = ts.logicalToCoordinate(logical as any);
      }
      return x === null || y === null ? null : { x, y };
    };

    setRenderedDrawings((drawings || []).map(d => ({
      ...d,
      screenPoints: d.points.map(toScreen).filter(Boolean)
    })));

    setRenderedTrades(activeTrades.map(t => {
      const entryY = series.priceToCoordinate(Number(t.entry_price));
      const tpY = t.take_profit ? series.priceToCoordinate(t.take_profit) : null;
      const slY = t.stop_loss ? series.priceToCoordinate(t.stop_loss) : null;
      const currentPrice = formattedData[formattedData.length - 1]?.close || 0;
      const sideFactor = t.side === 'sell' ? -1 : 1;
      const livePnl = (currentPrice - Number(t.entry_price)) * sideFactor * (Number(t.quantity || 0) * 100000);
      return { ...t, entryY, tpY, slY, livePnl };
    }));
  };

  useEffect(() => {
    updateAllOverlays();
    const handler = () => requestAnimationFrame(updateAllOverlays);
    const timeScale = chartRef.current?.timeScale();
    if (timeScale) {
      timeScale.subscribeVisibleLogicalRangeChange(handler);
      return () => timeScale.unsubscribeVisibleLogicalRangeChange(handler);
    }
  }, [drawings, activeTrades, formattedData]);

  return (
    <div className="w-full h-full min-h-0 bg-[#050505] relative overflow-hidden">
      <div
        ref={chartContainerRef}
        className="w-full relative"
        style={{ height, minHeight: '500px', background: '#050505' }}
      />
      <div className="pointer-events-none absolute left-5 bottom-20 z-20 flex items-center gap-2 text-white/25">
        <div className="text-2xl font-black tracking-tighter">TV</div>
        <div className="text-[10px] font-black uppercase tracking-[0.22em]">FX Journal Replay</div>
      </div>

      {formattedData.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center text-white/40 text-sm font-medium">
          No candle data available. Load data or select a session.
        </div>
      )}

      <svg
        className={cn("absolute inset-0", (dragHandle || tradeDragHandle || renderedDrawings.length > 0 || activeTrades.length > 0) ? "pointer-events-auto" : "pointer-events-none")}
        style={{ zIndex: 10 }}
        onPointerMove={handleSvgPointerMove}
        onPointerUp={handleSvgPointerUp}
        onPointerCancel={handleSvgPointerUp}
      >
        {renderedDrawings.map(d => {
          const isSelected = d.id === selectedDrawingId;
          const color = d.style?.color || '#f8fafc';
          const p0 = d.screenPoints[0];
          const p1 = d.screenPoints[1];

          return (
            <g key={d.id} className={cn("transition-opacity", isSelected ? "opacity-100" : "opacity-70")}>
              {d.type === 'Horizontal Line' && p0 && (
                <>
                  <line x1={0} y1={p0.y} x2="100%" y2={p0.y} stroke={color} strokeWidth="1" strokeDasharray="4 4" />
                  {isSelected && <circle cx="50%" cy={p0.y} r="5" fill="#3b82f6" stroke="white" pointerEvents="auto" cursor="ns-resize" onPointerDown={(event) => { event.stopPropagation(); setDragHandle({ drawingId: d.id, pointIndex: 0 }); }} />}
                </>
              )}
              {d.type === 'Trend Line' && p0 && p1 && (
                <>
                  <line x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke={color} strokeWidth="2" />
                  {isSelected && (
                    <>
                      <circle cx={p0.x} cy={p0.y} r="5" fill="#3b82f6" stroke="white" pointerEvents="auto" cursor="move" onPointerDown={(event) => { event.stopPropagation(); setDragHandle({ drawingId: d.id, pointIndex: 0 }); }} />
                      <circle cx={p1.x} cy={p1.y} r="5" fill="#3b82f6" stroke="white" pointerEvents="auto" cursor="move" onPointerDown={(event) => { event.stopPropagation(); setDragHandle({ drawingId: d.id, pointIndex: 1 }); }} />
                    </>
                  )}
                </>
              )}
              {d.type === 'Rectangle' && p0 && p1 && (
                <>
                  <rect
                    x={Math.min(p0.x, p1.x)}
                    y={Math.min(p0.y, p1.y)}
                    width={Math.abs(p1.x - p0.x)}
                    height={Math.abs(p1.y - p0.y)}
                    fill={d.style?.fillColor || `${color}22`}
                    stroke={color}
                    strokeWidth="1.5"
                    strokeDasharray={d.style?.lineStyle === 'dashed' ? '5 4' : undefined}
                  />
                  {isSelected && (
                    <>
                      <circle cx={p0.x} cy={p0.y} r="5" fill="#3b82f6" stroke="white" pointerEvents="auto" cursor="move" onPointerDown={(event) => { event.stopPropagation(); setDragHandle({ drawingId: d.id, pointIndex: 0 }); }} />
                      <circle cx={p1.x} cy={p1.y} r="5" fill="#3b82f6" stroke="white" pointerEvents="auto" cursor="move" onPointerDown={(event) => { event.stopPropagation(); setDragHandle({ drawingId: d.id, pointIndex: 1 }); }} />
                    </>
                  )}
                </>
              )}
            </g>
          );
        })}

        {renderedTrades.map(t => {
          if (t.entryY === null || t.entryY === undefined) return null;
          const currentPrice = data[data.length - 1]?.close || 0;
          const pnl = t.livePnl ?? ((currentPrice - t.entry_price) * (t.side === 'sell' ? -1 : 1) * (Number(t.quantity || 0) * 100000));
          const sideLabel = t.side === 'sell' ? 'SELL' : 'BUY';

          return (
            <g key={t.id}>
              <line x1={0} y1={t.entryY} x2="100%" y2={t.entryY} stroke="white" strokeWidth="1" />
              <text x={10} y={t.entryY - 5} fill="white" fontSize="10" fontWeight="900" className="uppercase tracking-tighter">
                {sideLabel} {Number(t.quantity || 0).toFixed(2)} lots @ {Number(t.entry_price).toFixed(5)} | P&amp;L {formatCurrency(pnl)}
              </text>

              {t.tpY !== null && (
                <g>
                  <rect x="0" y={Math.min(t.entryY, t.tpY)} width="100%" height={Math.abs(t.entryY - t.tpY)} fill="rgba(38, 166, 154, 0.08)" />
                  <line x1={0} y1={t.tpY} x2="100%" y2={t.tpY} stroke="#10b981" strokeWidth="1" strokeDasharray="4 4" />
                  <text x={10} y={t.tpY - 5} fill="#10b981" fontSize="9" fontWeight="800">TP: {t.take_profit?.toFixed(5)}</text>
                  <circle cx="97%" cy={t.tpY} r="6" fill="#10b981" stroke="white" strokeWidth="1" pointerEvents="auto" cursor="ns-resize" onPointerDown={(event) => { event.stopPropagation(); setTradeDragHandle({ tradeId: t.id, type: 'tp' }); }} />
                </g>
              )}

              {t.slY !== null && (
                <g>
                  <rect x="0" y={Math.min(t.entryY, t.slY)} width="100%" height={Math.abs(t.entryY - t.slY)} fill="rgba(239, 83, 80, 0.08)" />
                  <line x1={0} y1={t.slY} x2="100%" y2={t.slY} stroke="#f59e0b" strokeWidth="1" strokeDasharray="4 4" />
                  <text x={10} y={t.slY - 5} fill="#f59e0b" fontSize="9" fontWeight="800">SL: {t.stop_loss?.toFixed(5)}</text>
                  <circle cx="97%" cy={t.slY} r="6" fill="#f59e0b" stroke="white" strokeWidth="1" pointerEvents="auto" cursor="ns-resize" onPointerDown={(event) => { event.stopPropagation(); setTradeDragHandle({ tradeId: t.id, type: 'sl' }); }} />
                </g>
              )}

              <foreignObject x="90%" y={t.entryY - 15} width="100" height="30">
                <button
                  onClick={() => onCloseTrade?.(t.id)}
                  className="bg-red-500 hover:bg-red-600 text-white text-[8px] font-black px-2 py-1 rounded shadow-lg pointer-events-auto transition-all uppercase"
                >
                  Close
                </button>
              </foreignObject>
            </g>
          );
        })}
      </svg>

      {activeDrawingTool && (
        <div className="absolute left-1/2 top-10 -translate-x-1/2 bg-black/85 border border-white/20 px-6 py-3 rounded-md flex items-center gap-4 z-50">
          <div className="w-2 h-2 rounded-full bg-white animate-pulse" />
          <span className="text-[10px] font-black text-white uppercase tracking-[4px]">{activeDrawingTool} MODE</span>
          <div className="h-4 w-px bg-white/10" />
          <span className="text-[9px] font-bold text-white/40 uppercase tracking-widest">Click chart to place points</span>
        </div>
      )}

      <ChartContextMenu
        onBuy={(price) => onChartPointClick?.({ time: null, price, direction: 'BUY' })}
        onSell={(price) => onChartPointClick?.({ time: null, price, direction: 'SELL' })}
        seriesRef={seriesRef}
        containerRef={chartContainerRef}
      />
    </div>
  );
}

function ChartContextMenu({ onBuy, onSell, seriesRef, containerRef }: {
  onBuy: (price: number) => void;
  onSell: (price: number) => void;
  seriesRef: React.RefObject<any>;
  containerRef: React.RefObject<HTMLDivElement | null>;
}) {
  const [menu, setMenu] = useState<{ x: number, y: number, price: number } | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      const rect = container.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const price = seriesRef.current?.coordinateToPrice(y);
      if (price) setMenu({ x: e.clientX, y: e.clientY, price });
    };
    const handleClick = () => setMenu(null);
    container.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('click', handleClick);
    return () => { container.removeEventListener('contextmenu', handleContextMenu); window.removeEventListener('click', handleClick); };
  }, [containerRef, seriesRef]);

  if (!menu) return null;

  return (
    <div className="fixed z-[10000] bg-[#0a0a0c] border border-white/10 rounded-xl shadow-2xl p-1 min-w-[160px] backdrop-blur-xl" style={{ left: menu.x, top: menu.y }}>
      <div className="px-3 py-2 border-b border-white/5 mb-1">
        <span className="text-[8px] font-black text-white/30 uppercase tracking-widest">Price Level</span>
        <div className="text-[11px] font-black text-white">{menu.price.toFixed(5)}</div>
      </div>
      <button onClick={() => onBuy(menu.price)} className="w-full flex items-center gap-3 px-3 py-2 hover:bg-accent/10 text-accent rounded-lg transition-all">
        <ArrowUpCircle className="w-4 h-4" />
        <span className="text-[10px] font-black uppercase tracking-widest">Buy Market</span>
      </button>
      <button onClick={() => onSell(menu.price)} className="w-full flex items-center gap-3 px-3 py-2 hover:bg-red-500/10 text-red-500 rounded-lg transition-all">
        <ArrowDownCircle className="w-4 h-4" />
        <span className="text-[10px] font-black uppercase tracking-widest">Sell Market</span>
      </button>
    </div>
  );
}
