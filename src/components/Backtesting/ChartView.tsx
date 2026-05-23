import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { createChart, CandlestickSeries, HistogramSeries, ColorType, type Time, type IChartApi, type ISeriesApi, type CandlestickData } from 'lightweight-charts';
import { ArrowUpCircle, ArrowDownCircle, X } from 'lucide-react';
import { cn, formatCurrency } from '../../lib/utils';
import { getDefaultPositionLevels, getPositionBoxWidth } from '../../lib/positionSizing';
import { barsFromWidthPx, getDrawingWidthPx } from '../../lib/drawingUtils';

interface ChartViewProps {
  data: any[];
  historicalData?: any[];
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
  onUpdateDrawing?: (id: string, updates: { points?: any[]; style?: Record<string, unknown> }) => void;
  activeTrades?: any[];
  closedTrades?: any[];
  onCloseTrade?: (tradeId: string) => void;
  onPartialCloseTrade?: (tradeId: string, quantity: number) => void;
  onUpdateTrade?: (tradeId: string, updates: { take_profit?: number | null; stop_loss?: number | null }) => void;
  sessionStartTime?: number | null;
  symbol?: string;
  showVolume?: boolean;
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

function contractSizeForSymbol(symbol: string): number {
  const normalized = String(symbol || '').toUpperCase().replace(/[^A-Z]/g, '');
  if (normalized.includes('XAU')) return 100;
  if (normalized.includes('XAG')) return 5000;
  if (normalized.includes('BTC') || normalized.includes('ETH')) return 1;
  return 100000;
}

export default function ChartView({
  data,
  historicalData = [],
  equityCurve,
  indicators,
  drawings = [],
  markers = [],
  height = '100%',
  activeDrawingTool,
  pendingDrawingPoints = [],
  onChartPointClick,
  onChartReady,
  onChartInstance,
  onChartError,
  selectedDrawingId,
  onSelectDrawing,
  onUpdateDrawingPoints,
  onUpdateDrawing,
  activeTrades = [],
  closedTrades = [],
  onCloseTrade,
  onPartialCloseTrade,
  onUpdateTrade,
  sessionStartTime,
  symbol = 'EURUSD',
  showVolume = true,
}: ChartViewProps) {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<any>(null);
  const histSeriesRef = useRef<any>(null);
  const volumeSeriesRef = useRef<any>(null);
  const sessionDividerRef = useRef<any>(null);
  const [renderedDrawings, setRenderedDrawings] = useState<any[]>([]);
  const [renderedTrades, setRenderedTrades] = useState<any[]>([]);
  type DrawingDrag =
    | { kind: 'point'; drawingId: string; pointIndex: number }
    | { kind: 'width'; drawingId: string }
    | { kind: 'corner'; drawingId: string; corner: 'se' | 'ne' | 'sw' | 'nw' };
  const [dragHandle, setDragHandle] = useState<DrawingDrag | null>(null);
  const onUpdateDrawingRef = useRef(onUpdateDrawing);
  const [tradeDragHandle, setTradeDragHandle] = useState<{ tradeId: string; type: 'tp' | 'sl' } | null>(null);
  const [hoverPoint, setHoverPoint] = useState<{ time: any; price: number } | null>(null);
  
  const activeDrawingToolRef = useRef<string | null>(activeDrawingTool ?? null);
  const onChartPointClickRef = useRef(onChartPointClick);
  const onSelectDrawingRef = useRef(onSelectDrawing);
  const onUpdateDrawingPointsRef = useRef(onUpdateDrawingPoints);
  const onUpdateTradeRef = useRef(onUpdateTrade);

  useEffect(() => { activeDrawingToolRef.current = activeDrawingTool ?? null; }, [activeDrawingTool]);
  useEffect(() => { onChartPointClickRef.current = onChartPointClick; }, [onChartPointClick]);
  useEffect(() => { onSelectDrawingRef.current = onSelectDrawing; }, [onSelectDrawing]);
  useEffect(() => { onUpdateDrawingPointsRef.current = onUpdateDrawingPoints; }, [onUpdateDrawingPoints]);
  useEffect(() => { onUpdateDrawingRef.current = onUpdateDrawing; }, [onUpdateDrawing]);
  useEffect(() => { onUpdateTradeRef.current = onUpdateTrade; }, [onUpdateTrade]);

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

    const getTimeVal = (t: Time) => {
      if (typeof t === 'number') return t;
      if (typeof t === 'string') return new Date(t).getTime();
      return new Date(t.year, t.month - 1, t.day).getTime();
    };

    const sorted = [...mapped].sort((a, b) => getTimeVal(a.time) - getTimeVal(b.time));
    const deduped = sorted.filter((c, i) => i === 0 || getTimeVal(c.time) !== getTimeVal(sorted[i-1].time));
    return deduped;
  }, [data, useBusinessDayTime]);

  const averageBarSeconds = useMemo(() => {
    const numeric = formattedData.map(c => Number(c.time)).filter(t => !isNaN(t));
    if (numeric.length < 2) return 60;
    const diffs = numeric.slice(1).map((t, i) => t - numeric[i]).filter(d => d > 0);
    return diffs.length ? Math.round(diffs.reduce((a, b) => a + b, 0) / diffs.length) : 60;
  }, [formattedData]);

  const coordinateToTime = useCallback((x: number) => {
    const chart = chartRef.current;
    if (!chart || formattedData.length === 0) return null;
    const ts = chart.timeScale();
    const logical = ts.coordinateToLogical(x);
    if (logical === null) return null;
    
    // Find nearest candle
    const idx = Math.floor(logical);
    if (idx >= 0 && idx < formattedData.length) {
       const baseT = Number(formattedData[idx].time);
       return (baseT + (logical - idx) * averageBarSeconds) as Time;
    }
    const lastT = Number(formattedData[formattedData.length-1].time);
    return (lastT + (logical - (formattedData.length - 1)) * averageBarSeconds) as Time;
  }, [formattedData, averageBarSeconds]);

  // 1. Chart Initialization - Runs ONCE
  useEffect(() => {
    if (!chartContainerRef.current) return;

    const chart = createChart(chartContainerRef.current, {
      autoSize: true,
      layout: { 
        background: { type: ColorType.Solid, color: '#030304' }, 
        textColor: '#c9cbd1', 
        fontSize: 12,
        fontFamily: 'Inter, ui-sans-serif, system-ui'
      },
      grid: { 
        vertLines: { color: 'rgba(255, 255, 255, 0.05)' }, 
        horzLines: { color: 'rgba(255, 255, 255, 0.05)' } 
      },
      timeScale: { 
        borderColor: 'rgba(255, 255, 255, 0.12)', 
        timeVisible: true, 
        secondsVisible: true, 
        rightOffset: 12, 
        barSpacing: 6 
      },
      rightPriceScale: { borderColor: 'rgba(255, 255, 255, 0.12)', autoScale: true },
      crosshair: { mode: 1, vertLine: { color: '#71717a' }, horzLine: { color: '#71717a' } },
    });

    // Historical series — dimmed grey
    const histSeries = chart.addSeries(CandlestickSeries, {
      upColor: 'rgba(156, 163, 175, 0.3)',
      downColor: 'rgba(156, 163, 175, 0.3)',
      borderVisible: false,
      wickUpColor: 'rgba(156, 163, 175, 0.3)',
      wickDownColor: 'rgba(156, 163, 175, 0.3)',
      priceLineVisible: false,
      lastValueVisible: false,
    });

    const series = chart.addSeries(CandlestickSeries, {
      upColor: '#00c2a8', 
      downColor: '#ff5252', 
      wickUpColor: '#00c2a8', 
      wickDownColor: '#ff5252',
      borderVisible: true,
      borderUpColor: '#00c2a8',
      borderDownColor: '#ff5252'
    }) as any;

    series.priceScale().applyOptions({
      scaleMargins: { top: 0.08, bottom: showVolume ? 0.28 : 0.05 },
    });

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: 'volume',
    });
    chart.priceScale('volume').applyOptions({
      scaleMargins: { top: 0.82, bottom: 0 },
    });

    chartRef.current = chart;
    seriesRef.current = series;
    histSeriesRef.current = histSeries;
    volumeSeriesRef.current = volumeSeries;

    chart.subscribeClick((param) => {
      if (!param.point) return;
      const tool = activeDrawingToolRef.current;
      const price = series.coordinateToPrice(param.point.y);
      const time = coordinateToTime(param.point.x);

      if (tool && tool !== 'cursor' && price !== null && time !== null) {
        onChartPointClickRef.current?.({ time, price });
      } else if (price !== null) {
         const x = param.point.x;
         const y = param.point.y;
         const rect = chartContainerRef.current?.getBoundingClientRect();
         
         const hit = (renderedDrawingsRef.current || []).find(d => {
            if (!d.screenPoints || d.screenPoints.length === 0) return false;
            if (d.type === 'Horizontal Line') return Math.abs(d.screenPoints[0].y - y) < 10;
            return d.screenPoints.some((p: any) => Math.hypot(p.x - x, p.y - y) < 15);
         });
         onSelectDrawingRef.current?.(hit?.id || null, hit ? { x: x + (rect?.left || 0), y: y + (rect?.top || 0) } : null);
      }
    });

    chart.subscribeCrosshairMove((param) => {
      if (!param.point || !param.time) {
        setHoverPoint(null);
        return;
      }
      const price = series.coordinateToPrice(param.point.y);
      if (price !== null) {
        setHoverPoint({ time: param.time, price });
      }
    });

    onChartReady?.(true);
    onChartInstance?.(chart, series, chartContainerRef.current);

    return () => {
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, []); // Truly empty dependency array for initialization

  useEffect(() => {
    if (!seriesRef.current) return;
    seriesRef.current.priceScale().applyOptions({
      scaleMargins: { top: 0.08, bottom: showVolume ? 0.28 : 0.05 },
    });
    if (volumeSeriesRef.current) {
      chartRef.current?.priceScale('volume').applyOptions({
        scaleMargins: { top: showVolume ? 0.82 : 1, bottom: 0 },
      });
    }
  }, [showVolume]);

  // 2. Data Updates - Runs when formattedData changes
  useEffect(() => {
    if (!chartRef.current) return;

    const fmt = (arr: any[]) => (arr || [])
      .map((candle: any) => ({
        time: normalizeChartTime(candle.time, useBusinessDayTime),
        open: Number(candle.open),
        high: Number(candle.high),
        low: Number(candle.low),
        close: Number(candle.close),
      }))
      .filter((c: any) => c.time !== null)
      .sort((a: any, b: any) => Number(a.time) - Number(b.time))
      .filter((c: any, i: number, arr: any[]) => i === 0 || c.time !== arr[i-1].time);

    if (histSeriesRef.current) {
      histSeriesRef.current.setData(fmt(historicalData || []));
    }

    if (seriesRef.current && formattedData.length > 0) {
      seriesRef.current.setData(formattedData);

      if (volumeSeriesRef.current && showVolume) {
        const volData = (data || []).map((c: any) => {
          const t = normalizeChartTime(c.time, useBusinessDayTime);
          if (t === null) return null;
          const close = Number(c.close);
          const open = Number(c.open);
          return {
            time: t,
            value: Number(c.volume || 0),
            color: close >= open ? 'rgba(0, 194, 168, 0.45)' : 'rgba(255, 82, 82, 0.45)',
          };
        }).filter(Boolean);
        volumeSeriesRef.current.setData(volData as any);
      } else if (volumeSeriesRef.current) {
        volumeSeriesRef.current.setData([]);
      }
      
      // Fit content on initial load if not many candles
      if (formattedData.length + (historicalData?.length || 0) < 1000) {
        chartRef.current?.timeScale().fitContent();
      }
    }

    // Update Session Divider Marker
    if (sessionStartTime && chartRef.current) {
      const series = seriesRef.current;
      if (series && typeof series.setMarkers === 'function') {
        const markers = [{
          time: sessionStartTime as any,
          position: 'aboveBar' as const,
          color: 'rgba(34, 197, 94, 0.8)',
          shape: 'arrowDown' as const,
          text: 'SESSION START',
          size: 2,
        }];
        // Merge with existing markers if any
        series.setMarkers([...(propsMarkers.current || []), ...markers].sort((a,b) => Number(a.time) - Number(b.time)));
      }
    }
  }, [formattedData, historicalData, sessionStartTime, useBusinessDayTime, data, showVolume]);

  const propsMarkers = useRef(markers);
  useEffect(() => { propsMarkers.current = markers; }, [markers]);

  // 3. Marker Updates - Runs when markers change
  useEffect(() => {
    if (seriesRef.current && markers && typeof seriesRef.current.setMarkers === 'function') {
      seriesRef.current.setMarkers(markers);
    }
  }, [markers]);

  const renderedDrawingsRef = useRef<any[]>([]);
  useEffect(() => {
    renderedDrawingsRef.current = renderedDrawings;
  }, [renderedDrawings]);

  const updateAllOverlays = useCallback(() => {
    const chart = chartRef.current;
    const series = seriesRef.current;
    if (!chart || !series || formattedData.length === 0) return;

    const ts = chart.timeScale();
    const toScreen = (p: any) => {
      const y = series.priceToCoordinate(p.price);
      if (y === null) return null;
      
      const normT = normalizeChartTime(p.time, useBusinessDayTime);
      if (!normT) return null;

      let x = ts.timeToCoordinate(normT);
      if (x === null) {
         // Fallback interpolation
         const timeVal = typeof normT === 'number' 
           ? normT 
           : typeof normT === 'string' 
             ? new Date(normT).getTime() / 1000 
             : new Date(`${(normT as any).year}-${(normT as any).month}-${(normT as any).day}`).getTime() / 1000;
         let low = 0, high = formattedData.length - 1, nearestIdx = 0;
         while (low <= high) {
           const mid = Math.floor((low + high) / 2);
           const midT = Number(formattedData[mid].time);
           if (midT <= timeVal) { nearestIdx = mid; low = mid + 1; }
           else { high = mid - 1; }
         }
         const nearestT = Number(formattedData[nearestIdx].time);
         const logical = nearestIdx + (timeVal - nearestT) / averageBarSeconds;
         x = ts.logicalToCoordinate(logical as any);
      }
      return x === null ? null : { x, y };
    };

    setRenderedDrawings((drawings || []).map(d => ({
      ...d,
      screenPoints: (d.points || []).map(toScreen).filter(Boolean)
    })));

    setRenderedTrades(activeTrades.map(t => {
      const entryY = series.priceToCoordinate(Number(t.entry_price));
      const tpY = t.take_profit ? series.priceToCoordinate(t.take_profit) : null;
      const slY = t.stop_loss ? series.priceToCoordinate(t.stop_loss) : null;
      const normTime = normalizeChartTime(t.entry_time, useBusinessDayTime);
      const entryX = normTime ? ts.timeToCoordinate(normTime as Time) : null;
      
      const lastCandle = formattedData[formattedData.length - 1];
      const currentPrice = lastCandle ? Number(lastCandle.close) : 0;
      const sideFactor = t.side === 'sell' ? -1 : 1;
      const livePnl = (currentPrice - Number(t.entry_price)) * sideFactor * (Number(t.quantity || 0) * contractSizeForSymbol(t.symbol));
      return { ...t, entryY, entryX, tpY, slY, livePnl };
    }));
  }, [drawings, activeTrades, formattedData, useBusinessDayTime, averageBarSeconds]);

  useEffect(() => {
    updateAllOverlays();
    const ts = chartRef.current?.timeScale();
    if (ts) {
      ts.subscribeVisibleLogicalRangeChange(updateAllOverlays);
      return () => ts.unsubscribeVisibleLogicalRangeChange(updateAllOverlays);
    }
  }, [updateAllOverlays]);

  const handleSvgPointerDown = (e: any) => {
    if (!activeDrawingToolRef.current || activeDrawingToolRef.current === 'cursor') return;
    const rect = chartContainerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const price = seriesRef.current?.coordinateToPrice(y);
    const time = coordinateToTime(x);
    if (price !== null && time !== null) {
      // Prevent event from bubbling if handled
      e.preventDefault();
      e.stopPropagation();
      onChartPointClickRef.current?.({ time, price });
    }
  };

  const handleSvgPointerMove = (e: any) => {
    if (!dragHandle && !tradeDragHandle) return;
    const rect = chartContainerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const price = seriesRef.current?.coordinateToPrice(y);
    const time = coordinateToTime(x);

    const barSpacing = chartRef.current?.timeScale?.()?.options?.()?.barSpacing ?? 6;

    if (dragHandle?.kind === 'point' && price !== null && time !== null) {
      const drawing = drawings.find(d => d.id === dragHandle.drawingId);
      if (drawing) {
        const next = [...drawing.points];
        const lockTime = ['Horizontal Line', 'Horizontal Ray'].includes(drawing.type);
        const lockPrice = drawing.type === 'Vertical Line';
        next[dragHandle.pointIndex] = {
          time: lockTime ? next[dragHandle.pointIndex].time : time,
          price: lockPrice ? next[dragHandle.pointIndex].price : price,
        };
        if (drawing.type === 'Long Position' || drawing.type === 'Short Position') {
          if (dragHandle.pointIndex === 0) {
            next[1] = { ...next[1], time };
            next[2] = { ...next[2], time };
          }
        }
        onUpdateDrawingPointsRef.current?.(dragHandle.drawingId, next);
        onUpdateDrawingRef.current?.(dragHandle.drawingId, { points: next });
      }
    } else if (dragHandle?.kind === 'width' && price !== null) {
      const drawing = drawings.find(d => d.id === dragHandle.drawingId);
      if (drawing) {
        const rendered = renderedDrawings.find(rd => rd.id === drawing.id);
        const entryX = rendered?.screenPoints?.[0]?.x ?? x;
        const newWidth = Math.max(48, x - entryX + 24);
        const widthBars = barsFromWidthPx(newWidth, barSpacing);
        onUpdateDrawingRef.current?.(dragHandle.drawingId, {
          style: { ...drawing.style, widthBars },
        });
      }
    } else if (dragHandle?.kind === 'corner' && price !== null && time !== null) {
      const drawing = drawings.find(d => d.id === dragHandle.drawingId);
      if (drawing && drawing.points.length >= 2) {
        const next = [...drawing.points];
        const c = dragHandle.corner;
        if (c === 'se' || c === 'ne') next[1] = { time, price: c === 'ne' ? next[0].price : price };
        if (c === 'sw' || c === 'nw') next[0] = { time: c === 'nw' ? next[1].time : time, price: c === 'nw' ? next[1].price : price };
        if (c === 'ne' || c === 'nw') next[1] = { ...next[1], price };
        if (c === 'se' || c === 'sw') next[0] = { ...next[0], price };
        onUpdateDrawingPointsRef.current?.(dragHandle.drawingId, next);
        onUpdateDrawingRef.current?.(dragHandle.drawingId, { points: next });
      }
    } else if (tradeDragHandle && price !== null) {
      onUpdateTradeRef.current?.(tradeDragHandle.tradeId, {
        [tradeDragHandle.type === 'tp' ? 'take_profit' : 'stop_loss']: Number(price.toFixed(5))
      });
    }
  };

  return (
    <div className="w-full h-full bg-[#050505] relative overflow-hidden group">
      <div ref={chartContainerRef} className="w-full h-full" style={{ background: '#030304' }} />
      
      <svg
        className={cn("absolute inset-0 z-10 w-full h-full", (activeDrawingTool || dragHandle || tradeDragHandle) ? "pointer-events-auto" : "pointer-events-none")}
        onPointerDown={handleSvgPointerDown}
        onPointerMove={handleSvgPointerMove}
        onPointerUp={() => { setDragHandle(null); setTradeDragHandle(null); }}
      >
        <defs>
          <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
            <polygon points="0 0, 10 3.5, 0 7" fill="currentColor" />
          </marker>
        </defs>

        {renderedDrawings.map(d => {
          const isSelected = d.id === selectedDrawingId;
          const color = d.style?.color || '#f8fafc';
          const points = d.screenPoints || [];
          if (!points.length) return null;
          const p0 = points[0];
          const p1 = points[1];

          return (
            <g key={d.id} className={cn("transition-opacity", isSelected ? "opacity-100" : "opacity-70")}>
              {d.type === 'Horizontal Line' && (
                <line x1={0} y1={p0.y} x2="100%" y2={p0.y} stroke={color} strokeWidth="1.5" strokeDasharray={d.style?.lineStyle === 'dashed' ? '5 5' : undefined} />
              )}
              {d.type === 'Horizontal Ray' && p0 && (
                <line x1={p0.x} y1={p0.y} x2="100%" y2={p0.y} stroke={color} strokeWidth="1.5" />
              )}
              {d.type === 'Vertical Line' && p0 && (
                <line x1={p0.x} y1={0} x2={p0.x} y2="100%" stroke={color} strokeWidth="1.5" strokeDasharray="4 4" />
              )}
              {d.type === 'Circle' && p0 && p1 && (
                <ellipse cx={(p0.x + p1.x) / 2} cy={(p0.y + p1.y) / 2} rx={Math.abs(p1.x - p0.x) / 2} ry={Math.abs(p1.y - p0.y) / 2} fill={`${color}12`} stroke={color} strokeWidth="1.5" />
              )}
              {d.type === 'Crosshair' && p0 && (
                <g>
                  <line x1={0} y1={p0.y} x2="100%" y2={p0.y} stroke={color} strokeWidth="1" opacity="0.6" />
                  <line x1={p0.x} y1={0} x2={p0.x} y2="100%" stroke={color} strokeWidth="1" opacity="0.6" />
                </g>
              )}
              {d.type === 'Trend Line' && p0 && p1 && (
                <line x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke={color} strokeWidth="2" strokeDasharray={d.style?.lineStyle === 'dashed' ? '5 5' : undefined} />
              )}
              {d.type === 'Arrow' && p0 && p1 && (
                <line x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke={color} strokeWidth="2" markerEnd="url(#arrowhead)" />
              )}
              {d.type === 'Ray' && p0 && p1 && (
                <line x1={p0.x} y1={p0.y} x2={p0.x + (p1.x - p0.x) * 100} y2={p0.y + (p1.y - p0.y) * 100} stroke={color} strokeWidth="2" />
              )}
              {d.type === 'Rectangle' && p0 && p1 && (
                <rect x={Math.min(p0.x, p1.x)} y={Math.min(p0.y, p1.y)} width={Math.abs(p1.x - p0.x)} height={Math.abs(p1.y - p0.y)} fill={`${color}15`} stroke={color} strokeWidth="1.5" />
              )}
              {d.type === 'Fib Retracement' && p0 && p1 && (
                 <g>
                   {[0, 0.236, 0.382, 0.5, 0.618, 0.786, 1].map(lvl => {
                      const price = d.points[0].price - (d.points[0].price - d.points[1].price) * lvl;
                      const y = seriesRef.current?.priceToCoordinate(price);
                      if (y === null) return null;
                      return <line key={lvl} x1={Math.min(p0.x, p1.x)} y1={y} x2={Math.max(p0.x, p1.x)} y2={y} stroke={color} strokeWidth="0.5" opacity="0.4" />;
                   })}
                 </g>
              )}
              {d.type === 'Text' && (
                <text x={p0.x} y={p0.y} fill={color} fontSize="14" fontWeight="bold">{d.text || 'Text'}</text>
              )}
              {(d.type === 'Long Position' || d.type === 'Short Position') && points.length >= 3 && (
                <g>
                  {(() => {
                    const isLong = d.type === 'Long Position';
                    const pEntry = points[0];
                    const pTP = points[1];
                    const pSL = points[2];

                    const yEntry = pEntry.y;
                    const yTP = pTP.y;
                    const ySL = pSL.y;
                    const entryX = pEntry.x;
                    const barSp = chartRef.current?.timeScale?.()?.options?.()?.barSpacing ?? 6;
                    const width = getDrawingWidthPx(d, barSp, getPositionBoxWidth(chartRef.current, chartContainerRef.current?.clientWidth || 1000));
                    const left = Math.max(8, Math.min(entryX, (chartContainerRef.current?.clientWidth || 1000) - width - 8));

                    const entryPriceValue = Number(pEntry?.price ?? 0);
                    const tpPriceValue = Number(pTP?.price ?? 0);
                    const slPriceValue = Number(pSL?.price ?? 0);
                    const tpDiff = Math.abs(tpPriceValue - entryPriceValue);
                    const slDiff = Math.abs(slPriceValue - entryPriceValue);
                    const rr = entryPriceValue > 0 && slDiff > 0 ? (tpDiff / slDiff).toFixed(2) : '0.00';
                    const tpPct = entryPriceValue > 0 ? ((tpDiff / entryPriceValue) * 100).toFixed(2) : '0.00';
                    const slPct = entryPriceValue > 0 ? ((slDiff / entryPriceValue) * 100).toFixed(2) : '0.00';
                    const pips = (diff: number) => Number((diff * 10000).toFixed(1));

                    return (
                      <g>
                        <rect x={left} y={Math.min(yEntry, yTP)} width={width} height={Math.abs(yEntry - yTP)} fill={isLong ? '#10b981' : '#ef4444'} opacity={0.18} />
                        <rect x={left} y={Math.min(yEntry, ySL)} width={width} height={Math.abs(yEntry - ySL)} fill={isLong ? '#ef4444' : '#10b981'} opacity={0.18} />

                        <line x1={left} y1={yEntry} x2={left + width} y2={yEntry} stroke="#ffffffcc" strokeWidth="1.5" strokeDasharray="4 4" />
                        <line x1={left} y1={yTP} x2={left + width} y2={yTP} stroke={isLong ? '#10b981' : '#ef4444'} strokeWidth="1.5" />
                        <line x1={left} y1={ySL} x2={left + width} y2={ySL} stroke={isLong ? '#ef4444' : '#10b981'} strokeWidth="1.5" />
                        <line x1={entryX} y1={Math.min(yTP, ySL)} x2={entryX} y2={Math.max(yTP, ySL)} stroke="#ffffff66" strokeWidth="1" strokeDasharray="4 4" />

                        <foreignObject x={left + 6} y={Math.min(yEntry, yTP) - 34} width="126" height="28">
                          <div className={cn("flex items-center justify-center rounded-xl border border-white/15 text-[8px] font-black uppercase text-white shadow-lg h-full", isLong ? "bg-[#10b981]/95" : "bg-[#ef4444]/95")}> 
                            <span>{isLong ? 'LONG POSITION' : 'SHORT POSITION'}</span>
                          </div>
                        </foreignObject>

                        <foreignObject x={left + 6} y={Math.max(yEntry, ySL) + 6} width="126" height="28">
                          <div className="flex items-center justify-between rounded-xl border border-white/15 bg-[#0f172a]/95 px-2 text-[8px] font-black uppercase text-white h-full">
                            <span>R:R {rr}</span>
                            <span>{pips(tpDiff)} pips</span>
                          </div>
                        </foreignObject>

                        <foreignObject x={left + width + 10} y={Math.min(yEntry, yTP)} width="120" height="36">
                          <div className="flex flex-col rounded-xl border border-white/15 bg-[#070a0f]/95 text-[8px] font-black uppercase text-white h-full p-1">
                            <span className="text-[#10b981]">{isLong ? 'Target' : 'Stop'}</span>
                            <span>{Number(pTP?.price ?? 0).toFixed(5)}</span>
                          </div>
                        </foreignObject>

                        <foreignObject x={left + width + 10} y={Math.max(yEntry, ySL) - 36} width="120" height="36">
                          <div className="flex flex-col rounded-xl border border-white/15 bg-[#070a0f]/95 text-[8px] font-black uppercase text-white h-full p-1">
                            <span className="text-[#ef4444]">{isLong ? 'Stop' : 'Target'}</span>
                            <span>{Number(pSL?.price ?? 0).toFixed(5)}</span>
                          </div>
                        </foreignObject>
                      </g>
                    );
                  })()}
                </g>
              )}
              {isSelected && (
                <>
                  {points.map((p: any, idx: number) => (
                    <circle
                      key={`pt-${idx}`}
                      cx={p.x}
                      cy={p.y}
                      r="6"
                      fill="#3b82f6"
                      stroke="white"
                      strokeWidth="2"
                      pointerEvents="auto"
                      cursor="move"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setDragHandle({ kind: 'point', drawingId: d.id, pointIndex: idx });
                      }}
                    />
                  ))}
                  {(d.type === 'Long Position' || d.type === 'Short Position') && points[0] && (() => {
                    const barSp = chartRef.current?.timeScale?.()?.options?.()?.barSpacing ?? 6;
                    const w = getDrawingWidthPx(d, barSp, 80);
                    const left = Math.max(8, points[0].x);
                    const midY = (Math.min(...points.map((p: any) => p.y)) + Math.max(...points.map((p: any) => p.y))) / 2;
                    return (
                      <circle
                        cx={left + w}
                        cy={midY}
                        r="6"
                        fill="#f59e0b"
                        stroke="white"
                        strokeWidth="2"
                        pointerEvents="auto"
                        cursor="ew-resize"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setDragHandle({ kind: 'width', drawingId: d.id });
                        }}
                      />
                    );
                  })()}
                  {d.type === 'Rectangle' && p0 && p1 && (
                    <>
                      {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => {
                        const cx = corner.includes('w') ? Math.min(p0.x, p1.x) : Math.max(p0.x, p1.x);
                        const cy = corner.includes('n') ? Math.min(p0.y, p1.y) : Math.max(p0.y, p1.y);
                        return (
                          <circle
                            key={corner}
                            cx={cx}
                            cy={cy}
                            r="6"
                            fill="#f59e0b"
                            stroke="white"
                            strokeWidth="2"
                            pointerEvents="auto"
                            cursor="nwse-resize"
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              setDragHandle({ kind: 'corner', drawingId: d.id, corner });
                            }}
                          />
                        );
                      })}
                    </>
                  )}
                  {(d.type === 'Circle' || d.type === 'Fib Retracement') && p0 && p1 && (
                    <circle
                      cx={p1.x}
                      cy={p1.y}
                      r="6"
                      fill="#f59e0b"
                      stroke="white"
                      strokeWidth="2"
                      pointerEvents="auto"
                      cursor="nwse-resize"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setDragHandle({ kind: 'point', drawingId: d.id, pointIndex: 1 });
                      }}
                    />
                  )}
                </>
              )}
            </g>
          );
        })}

        {renderedTrades.map(t => {
          if (t.entryY === null || t.entryX === null) return null;
          const labelX = Math.max(t.entryX + 10, 50);
          return (
            <g key={t.id}>
               <line x1={0} y1={t.entryY} x2="100%" y2={t.entryY} stroke="#3b82f6" strokeDasharray="4 4" />
               <PriceTag 
                 x={labelX} 
                 y={t.entryY} 
                 color="#3b82f6" 
                 text={`${t.side.toUpperCase()} ${t.quantity} @ ${t.entry_price}`} 
                 value={formatCurrency(t.livePnl)} 
                 onClose={() => onCloseTrade?.(t.id)}
                 onPartial={(qty) => onPartialCloseTrade?.(t.id, qty)}
               />
               {t.tpY !== null && <line x1={0} y1={t.tpY} x2="100%" y2={t.tpY} stroke="#10b981" strokeDasharray="4 4" />}
               {t.slY !== null && <line x1={0} y1={t.slY} x2="100%" y2={t.slY} stroke="#ef4444" strokeDasharray="4 4" />}
            </g>
          );
        })}

        {/* Closed Trades Lines */}
        {closedTrades?.map(t => {
          if (!t.entry_time || !t.exit_time || !t.entry_price || !t.exit_price) return null;
          const ts = chartRef.current?.timeScale();
          const series = seriesRef.current;
          if (!ts || !series) return null;

          const nEntry = normalizeChartTime(t.entry_time, useBusinessDayTime);
          const nExit = normalizeChartTime(t.exit_time, useBusinessDayTime);
          if (!nEntry || !nExit) return null;

          const x0 = ts.timeToCoordinate(nEntry);
          const x1 = ts.timeToCoordinate(nExit);
          const y0 = series.priceToCoordinate(Number(t.entry_price));
          const y1 = series.priceToCoordinate(Number(t.exit_price));

          if (x0 === null || x1 === null || y0 === null || y1 === null) return null;

          const color = Number(t.profit) >= 0 ? '#10b981' : '#ef4444';

          return (
            <g key={`closed-${t.id}`} opacity="0.4">
               <line x1={x0} y1={y0} x2={x1} y2={y1} stroke={color} strokeWidth="1" strokeDasharray="2 2" />
               <circle cx={x0} cy={y0} r="2" fill={color} />
               <circle cx={x1} cy={y1} r="2" fill={color} />
            </g>
          );
        })}
        {/* Ghost Drawing Preview */}
        {activeDrawingTool && hoverPoint && (
          <g opacity="0.5">
            {(() => {
              const x = chartRef.current?.timeScale().timeToCoordinate(hoverPoint.time);
              const y = seriesRef.current?.priceToCoordinate(hoverPoint.price);
              if (x === null || y === null || x === undefined || y === undefined) return null;

              if (activeDrawingTool === 'Long Position' || activeDrawingTool === 'Short Position') {
                const isLong = activeDrawingTool === 'Long Position';
                const entryPrice = hoverPoint.price;
                const { tpPrice, slPrice } = getDefaultPositionLevels(entryPrice, symbol, isLong);
                
                const yTP = seriesRef.current?.priceToCoordinate(tpPrice);
                const ySL = seriesRef.current?.priceToCoordinate(slPrice);
                if (yTP === null || ySL === null) return null;

                const width = getPositionBoxWidth(chartRef.current, chartContainerRef.current?.clientWidth || 1000);
                const left = Math.max(8, Math.min(x - width / 2, (chartContainerRef.current?.clientWidth || 1000) - width - 8));

                return (
                  <g opacity="0.5">
                    <rect x={left} y={Math.min(y, yTP)} width={width} height={Math.abs(y - yTP)} fill={isLong ? '#10b981' : '#ef4444'} opacity="0.14" />
                    <rect x={left} y={Math.min(y, ySL)} width={width} height={Math.abs(y - ySL)} fill={isLong ? '#ef4444' : '#10b981'} opacity="0.14" />
                    <line x1={left} y1={y} x2={left + width} y2={y} stroke="#ffffffcc" strokeWidth="1.2" strokeDasharray="4 4" />
                    <line x1={left} y1={yTP} x2={left + width} y2={yTP} stroke={isLong ? '#10b981' : '#ef4444'} strokeWidth="1.2" />
                    <line x1={left} y1={ySL} x2={left + width} y2={ySL} stroke={isLong ? '#ef4444' : '#10b981'} strokeWidth="1.2" />
                    <line x1={x} y1={Math.min(yTP, ySL)} x2={x} y2={Math.max(yTP, ySL)} stroke="#ffffff77" strokeWidth="1" strokeDasharray="4 4" />
                  </g>
                );
              }

              if (activeDrawingTool === 'Horizontal Line' || activeDrawingTool === 'Horizontal Ray') {
                return <line x1={0} y1={y} x2="100%" y2={y} stroke="#3179f5" strokeWidth="1" strokeDasharray="4 4" />;
              }

              if (activeDrawingTool === 'Vertical Line') {
                return <line x1={x} y1={0} x2={x} y2="100%" stroke="#3179f5" strokeWidth="1" strokeDasharray="4 4" />;
              }

              if (activeDrawingTool === 'Crosshair') {
                return (
                  <g opacity="0.7">
                    <line x1={0} y1={y} x2="100%" y2={y} stroke="#3179f5" strokeWidth="1" />
                    <line x1={x} y1={0} x2={x} y2="100%" stroke="#3179f5" strokeWidth="1" />
                  </g>
                );
              }

              if (activeDrawingTool === 'Trend Line' || activeDrawingTool === 'Ray' || activeDrawingTool === 'Rectangle' || activeDrawingTool === 'Circle') {
                 if (pendingDrawingPoints.length > 0) {
                    const firstPoint = pendingDrawingPoints[0];
                    const x0 = chartRef.current?.timeScale().timeToCoordinate(firstPoint.time);
                    const y0 = seriesRef.current?.priceToCoordinate(firstPoint.price);
                    if (x0 !== null && x0 !== undefined && y0 !== null && y0 !== undefined) {
                       if (activeDrawingTool === 'Rectangle') {
                          return <rect x={Math.min(x0, x)} y={Math.min(y0, y)} width={Math.abs(x - x0)} height={Math.abs(y - y0)} fill="#3179f520" stroke="#3179f5" strokeWidth="1" />;
                       }
                       if (activeDrawingTool === 'Circle') {
                          return <ellipse cx={(x0 + x) / 2} cy={(y0 + y) / 2} rx={Math.abs(x - x0) / 2} ry={Math.abs(y - y0) / 2} fill="#3179f520" stroke="#3179f5" strokeWidth="1" />;
                       }
                       return <line x1={x0} y1={y0} x2={x} y2={y} stroke="#3179f5" strokeWidth="1" strokeDasharray="4 4" />;
                    }
                 }
                 return <circle cx={x} cy={y} r="3" fill="#3179f5" />;
              }

              return null;
            })()}
          </g>
        )}
      </svg>
      
      {activeDrawingTool && (
        <div className="absolute left-1/2 top-10 -translate-x-1/2 bg-black/80 border border-white/10 px-4 py-2 rounded-full flex items-center gap-3 z-50 animate-in fade-in zoom-in duration-200">
          <div className="w-2 h-2 rounded-full bg-accent animate-pulse" />
          <span className="text-[10px] font-black uppercase tracking-widest text-white">{activeDrawingTool} MODE</span>
          <button onClick={() => onSelectDrawing?.(null, null)} className="ml-2 text-white/40 hover:text-white transition-colors"><X className="w-3 h-3" /></button>
        </div>
      )}

      <ChartContextMenu onBuy={(p: number) => onChartPointClick?.({ time: null, price: p, direction: 'BUY' })} onSell={(p: number) => onChartPointClick?.({ time: null, price: p, direction: 'SELL' })} seriesRef={seriesRef} containerRef={chartContainerRef} />
    </div>
  );
}

function PriceTag({ x, y, color, text, value, onClose, onPartial }: { 
  x: number; y: number; color: string; text: string; value: string;
  onClose?: () => void;
  onPartial?: (qty: number) => void;
}) {
  const [showMenu, setShowMenu] = useState(false);
  const [customQty, setCustomQty] = useState('');

  const currentQty = parseFloat(text.split(' ')[1]) || 0;

  return (
    <g className="select-none" onPointerDown={(e) => { e.stopPropagation(); setShowMenu(!showMenu); }}>
      <rect x={x} y={y - 10} width="180" height="24" fill={color} rx="4" />
      <text x={x + 8} y={y + 6} fill="white" fontSize="10" fontWeight="bold">{text}</text>
      <text x={x + 130} y={y + 6} fill="white" fontSize="10" fontWeight="bold" textAnchor="end" opacity="0.8">{value}</text>
      
      {/* Close Button X */}
      <g transform={`translate(${x + 160}, ${y - 4})`} onClick={(e) => { e.stopPropagation(); onClose?.(); }} className="cursor-pointer">
        <rect width="16" height="12" fill="white/20" rx="2" />
        <text x="8" y="9" fill="white" fontSize="9" textAnchor="middle" fontWeight="black">×</text>
      </g>

      {showMenu && (
        <foreignObject x={x} y={y + 15} width="180" height="160">
          <div className="bg-[#0a0a0c] border border-white/10 rounded-lg p-2 shadow-2xl space-y-2 pointer-events-auto">
             <div className="text-[8px] font-black uppercase text-white/40 tracking-widest mb-1">Partial Close</div>
             <div className="grid grid-cols-4 gap-1">
                {[0.25, 0.5, 0.75, 1].map(pct => (
                  <button 
                    key={pct}
                    onClick={() => onPartial?.(currentQty * pct)}
                    className="bg-white/5 hover:bg-accent hover:text-black py-1 rounded text-[8px] font-bold transition-all text-white"
                  >
                    {pct * 100}%
                  </button>
                ))}
             </div>
             <div className="flex gap-1">
                <input 
                  type="number" 
                  value={customQty}
                  onChange={(e) => setCustomQty(e.target.value)}
                  placeholder="Lot size"
                  className="bg-white/5 border border-white/10 rounded px-2 py-1 text-[9px] w-full text-white outline-none"
                />
                <button 
                  onClick={() => customQty && onPartial?.(parseFloat(customQty))}
                  className="bg-accent/20 text-accent hover:bg-accent hover:text-black px-2 py-1 rounded text-[8px] font-bold"
                >
                  SET
                </button>
             </div>
             <button 
               onClick={onClose}
               className="w-full bg-red-500/20 text-red-500 hover:bg-red-500 hover:text-white py-1 rounded text-[9px] font-black uppercase"
             >
               Full Close
             </button>
          </div>
        </foreignObject>
      )}
    </g>
  );
}

function ChartContextMenu({ onBuy, onSell, seriesRef, containerRef }: any) {
  const [menu, setMenu] = useState<any>(null);
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const handleCM = (e: any) => {
      e.preventDefault();
      const rect = container.getBoundingClientRect();
      const price = seriesRef.current?.coordinateToPrice(e.clientY - rect.top);
      if (price !== null && price !== undefined) setMenu({ x: e.clientX, y: e.clientY, price });
    };
    container.addEventListener('contextmenu', handleCM);
    window.addEventListener('click', () => setMenu(null));
    return () => container.removeEventListener('contextmenu', handleCM);
  }, [containerRef, seriesRef]);
  if (!menu) return null;
  return (
    <div className="fixed z-[10000] bg-[#0a0a0c] border border-white/10 rounded-xl p-1 shadow-2xl min-w-[140px]" style={{ left: menu.x, top: menu.y }}>
      <button onClick={() => onBuy(menu.price)} className="w-full text-left px-3 py-2 text-[10px] font-bold text-accent hover:bg-white/5 rounded-lg transition-all">BUY MARKET @ {menu.price.toFixed(5)}</button>
      <button onClick={() => onSell(menu.price)} className="w-full text-left px-3 py-2 text-[10px] font-bold text-red-500 hover:bg-white/5 rounded-lg transition-all">SELL MARKET @ {menu.price.toFixed(5)}</button>
    </div>
  );
}


