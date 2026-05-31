import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { formatInTimeZone } from 'date-fns-tz';
import { createChart, CandlestickSeries, HistogramSeries, ColorType, type Time, type IChartApi, type ISeriesApi, type CandlestickData } from 'lightweight-charts';
import { ArrowUpCircle, ArrowDownCircle, X } from 'lucide-react';
import { cn, formatCurrency } from '../../lib/utils';
import { getDefaultPositionLevels, getPositionBoxWidth } from '../../lib/positionSizing';
import { barsFromWidthPx, getDrawingWidthPx } from '../../lib/drawingUtils';
import { DrawingController, type DrawingToolType } from '../../lib/DrawingController';
import {
  DrawingManager,
  type IDrawing,
  type Anchor,
  type DrawingStyle,
  TrendLine,
  Arrow,
  ExtendedLine,
  HorizontalLine,
  HorizontalRay,
  VerticalLine,
  Rectangle,
  Circle,
  CrossLine,
  FibRetracement,
  AnchoredText,
} from 'lightweight-charts-drawing';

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
  onChartInstance?: (chart: any | null, series: any | null, container: HTMLElement | null, drawingManager?: DrawingManager | null) => void;
  onChartError?: (message: string) => void;
  selectedDrawingId?: string | null;
  onSelectDrawing?: (id: string | null, position: { x: number, y: number } | null) => void;
  onUpdateDrawingPoints?: (id: string, points: any[]) => void;
  onUpdateDrawing?: (id: string, updates: { points?: any[]; style?: Record<string, unknown> }) => void;
  onAddDrawing?: (drawing: any) => void;
  onDeleteDrawing?: (id: string) => void;
  activeTrades?: any[];
  closedTrades?: any[];
  onCloseTrade?: (tradeId: string) => void;
  onPartialCloseTrade?: (tradeId: string, quantity: number) => void;
  onUpdateTrade?: (tradeId: string, updates: { take_profit?: number | null; stop_loss?: number | null }) => void;
  sessionStartTime?: number | null;
  symbol?: string;
  showVolume?: boolean;
  timezone?: string;
  onHoverChange?: (point: { time: any; price: number } | null) => void;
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
    // Normalize both seconds and milliseconds to seconds.
    return (time > 100000000000 ? Math.floor(time / 1000) : Math.floor(time)) as Time;
  }

  const date = new Date(time);
  if (Number.isNaN(date.getTime())) return null;
  return Math.floor(date.getTime() / 1000) as Time;
};

// Simple throttle utility for performance
const throttle = (func: Function, limit: number) => {
  let inThrottle: boolean;
  return function (this: any, ...args: any[]) {
    if (!inThrottle) {
      func.apply(this, args);
      inThrottle = true;
      setTimeout(() => inThrottle = false, limit);
    }
  }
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
  onAddDrawing,
  onDeleteDrawing,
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
  timezone = 'UTC',
  onHoverChange,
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
    | { kind: 'move'; drawingId: string }
    | { kind: 'width'; drawingId: string }
    | { kind: 'corner'; drawingId: string; corner: 'se' | 'ne' | 'sw' | 'nw' };
  const [dragHandle, setDragHandle] = useState<DrawingDrag | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const onUpdateDrawingRef = useRef(onUpdateDrawing);
  const [tradeDragHandle, setTradeDragHandle] = useState<{ tradeId: string; type: 'tp' | 'sl' } | null>(null);
  const [hoverPoint, setHoverPoint] = useState<{ time: any; price: number } | null>(null);
  const isInitialMount = useRef(true);

  const activeDrawingToolRef = useRef<string | null>(activeDrawingTool ?? null);
  const drawingControllerRef = useRef<DrawingController | null>(null);
  const chartManagerRef = useRef<DrawingManager | null>(null);
  const drawingManagerEventsRef = useRef<Array<() => void>>([]);
  const syncingDrawingsRef = useRef(false);
  const pendingManagerUpdateRef = useRef<{ id: string; points: any[] } | null>(null);
  const managerUpdateTimerRef = useRef<any>(null);
  const onChartPointClickRef = useRef(onChartPointClick);
  const onSelectDrawingRef = useRef(onSelectDrawing);
  const onUpdateDrawingPointsRef = useRef(onUpdateDrawingPoints);
  const selectedDrawingIdRef = useRef<string | null>(selectedDrawingId ?? null);
  const onUpdateTradeRef = useRef(onUpdateTrade);
  const onAddDrawingRef = useRef(onAddDrawing);
  const onDeleteDrawingRef = useRef(onDeleteDrawing);

  useEffect(() => { activeDrawingToolRef.current = activeDrawingTool ?? null; }, [activeDrawingTool]);
  useEffect(() => { onChartPointClickRef.current = onChartPointClick; }, [onChartPointClick]);
  useEffect(() => { onSelectDrawingRef.current = onSelectDrawing; }, [onSelectDrawing]);
  useEffect(() => { onAddDrawingRef.current = onAddDrawing; }, [onAddDrawing]);
  useEffect(() => { onDeleteDrawingRef.current = onDeleteDrawing; }, [onDeleteDrawing]);
  useEffect(() => { onUpdateDrawingPointsRef.current = onUpdateDrawingPoints; }, [onUpdateDrawingPoints]);
  useEffect(() => { onUpdateDrawingRef.current = onUpdateDrawing; }, [onUpdateDrawing]);
  useEffect(() => { selectedDrawingIdRef.current = selectedDrawingId ?? null; }, [selectedDrawingId]);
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
    const deduped = sorted.filter((c, i) => i === 0 || getTimeVal(c.time) !== getTimeVal(sorted[i - 1].time));
    return deduped;
  }, [data, useBusinessDayTime]);

  const averageBarSeconds = useMemo(() => {
    const numeric = formattedData.map(c => Number(c.time)).filter(t => !isNaN(t));
    if (numeric.length < 2) return 60;
    const diffs = numeric.slice(1).map((t, i) => t - numeric[i]).filter(d => d > 0);
    return diffs.length ? Math.round(diffs.reduce((a, b) => a + b, 0) / diffs.length) : 60;
  }, [formattedData]);

  const getChartTime = useCallback((chart: IChartApi, x: number): Time | null => {
    const ts = chart.timeScale();
    if (typeof (ts as any).coordinateToTime === 'function') {
      return (ts as any).coordinateToTime(x as any) as Time | null;
    }

    const logical = ts.coordinateToLogical(x);
    if (logical === null) return null;

    const idx = Math.floor(logical);
    if (idx >= 0 && idx < formattedData.length) {
      const baseT = Number(formattedData[idx].time);
      if (!Number.isFinite(baseT)) return null;
      return (baseT + (logical - idx) * averageBarSeconds) as Time;
    }
    const lastT = Number(formattedData[formattedData.length - 1]?.time ?? NaN);
    if (!Number.isFinite(lastT)) return null;
    return (lastT + (logical - (formattedData.length - 1)) * averageBarSeconds) as Time;
  }, [formattedData, averageBarSeconds]);

  const LEGACY_TO_MANAGER_TOOL_MAP: Record<string, string> = {
    'Trend Line': 'trend-line',
    'Arrow': 'arrow',
    'Ray': 'extended-line',
    'Horizontal Line': 'horizontal-line',
    'Horizontal Ray': 'horizontal-ray',
    'Vertical Line': 'vertical-line',
    'Rectangle': 'rectangle',
    'Circle': 'circle',
    'Crosshair': 'cross-line',
    'Fib Retracement': 'fib-retracement',
    'Text': 'anchored-text',
  };

  const MANAGER_TO_LEGACY_TYPE_MAP: Record<string, string> = {
    'trend-line': 'Trend Line',
    'arrow': 'Arrow',
    'extended-line': 'Ray',
    'horizontal-line': 'Horizontal Line',
    'horizontal-ray': 'Horizontal Ray',
    'vertical-line': 'Vertical Line',
    'rectangle': 'Rectangle',
    'circle': 'Circle',
    'cross-line': 'Crosshair',
    'fib-retracement': 'Fib Retracement',
    'anchored-text': 'Text',
  };

  const isManagerTool = (tool?: string | null) => !!tool && Object.prototype.hasOwnProperty.call(LEGACY_TO_MANAGER_TOOL_MAP, tool);
  const getManagerToolType = (tool?: string | null) => tool ? LEGACY_TO_MANAGER_TOOL_MAP[tool] : null;

  const normalizeDrawingStyle = (style: any): Partial<DrawingStyle> => {
    const color = style?.color || '#f8fafc';
    return {
      lineColor: color,
      lineWidth: style?.lineWidth ?? 1,
      lineDash: style?.lineStyle === 'dashed' ? [4, 4] : undefined,
      fillColor: style?.fillColor || (style?.color ? `${style.color}22` : undefined),
      fillOpacity: style?.fillOpacity ?? 0.18,
      labelColor: color,
    };
  };

  const buildManagerDrawing = (drawing: any): IDrawing | null => {
    const anchors: Anchor[] = (drawing.points || [])
      .map((p: any) => {
        const time = normalizeChartTime(p.time, useBusinessDayTime);
        return time === null ? null : { time, price: Number(p.price) };
      })
      .filter(Boolean) as Anchor[];

    if (anchors.length === 0) return null;
    const style = normalizeDrawingStyle(drawing.style || {});
    const id = drawing.id || `manager-${Date.now()}`;

    switch (drawing.type) {
      case 'Trend Line':
        return new TrendLine(id, anchors, style);
      case 'Arrow':
        return new Arrow(id, anchors, style);
      case 'Ray':
        return new ExtendedLine(id, anchors, style, { extendLeft: true, extendRight: true });
      case 'Horizontal Line':
        return new HorizontalLine(id, anchors, style);
      case 'Horizontal Ray':
        return new HorizontalRay(id, anchors, style);
      case 'Vertical Line':
        return new VerticalLine(id, anchors, style);
      case 'Rectangle':
        return new Rectangle(id, anchors, style);
      case 'Circle':
        return new Circle(id, anchors, style);
      case 'Crosshair':
        return new CrossLine(id, anchors, style);
      case 'Fib Retracement':
        return new FibRetracement(id, anchors, style);
      case 'Text': {
        const textDrawing = new AnchoredText(id, anchors, style);
        if (drawing.text) textDrawing.setText(String(drawing.text));
        return textDrawing;
      }
      default:
        return null;
    }
  };

  const normalizeManagerDrawing = (drawing: IDrawing): any => ({
    id: drawing.id,
    type: MANAGER_TO_LEGACY_TYPE_MAP[drawing.type] ?? drawing.type,
    points: drawing.anchors.map((anchor) => ({ time: anchor.time, price: anchor.price })),
    style: {
      color: drawing.style?.lineColor || '#f8fafc',
      lineWidth: drawing.style?.lineWidth ?? 1,
      lineStyle: drawing.style?.lineDash ? 'dashed' : 'solid',
    },
    text: typeof (drawing as any).getText === 'function' ? (drawing as any).getText() : undefined,
  });

  const scheduleManagerUpdate = (id: string, points: any[]) => {
    pendingManagerUpdateRef.current = { id, points };
    if (managerUpdateTimerRef.current) {
      clearTimeout(managerUpdateTimerRef.current);
    }
    managerUpdateTimerRef.current = setTimeout(() => {
      if (pendingManagerUpdateRef.current) {
        onUpdateDrawingRef.current?.(pendingManagerUpdateRef.current.id, { points: pendingManagerUpdateRef.current.points });
        pendingManagerUpdateRef.current = null;
      }
    }, 150);
  };

  const timeToUnix = useCallback((time: any): number => {
    const normalized = normalizeChartTime(time, false);
    if (typeof normalized === 'number') return normalized;
    if (typeof normalized === 'string') return Math.floor(new Date(normalized).getTime() / 1000);
    if (normalized && typeof normalized === 'object') {
      return Math.floor(new Date(normalized.year, normalized.month - 1, normalized.day).getTime() / 1000);
    }
    return 0;
  }, []);

  const shiftPointTime = useCallback((time: any, seconds: number) => {
    const base = timeToUnix(time);
    return (base + seconds) as Time;
  }, [timeToUnix]);

  // 1. Chart Initialization - Runs when container has a valid size
  useEffect(() => {
    let ro: ResizeObserver | null = null;
    const init = () => {
      if (!chartContainerRef.current || chartRef.current) return;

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
      localization: {
        timeFormatter: (time: any) => {
          if (!time) return '';
          if (typeof time === 'object' && 'day' in time && 'month' in time && 'year' in time) {
            return `${String(time.month).padStart(2, '0')}/${String(time.day).padStart(2, '0')}`;
          }
          const numericTime = typeof time === 'number'
            ? time
            : typeof time === 'string' && /^\d+$/.test(time)
              ? Number(time)
              : NaN;
          const ms = Number.isFinite(numericTime)
            ? numericTime > 1e12
              ? numericTime
              : numericTime * 1000
            : NaN;
          const date = Number.isFinite(ms) ? new Date(ms) : new Date(String(time));
          if (Number.isNaN(date.getTime())) return String(time);

          // Unified formatting using provided timezone
          return formatInTimeZone(date, timezone, 'MMM d, HH:mm');
        }
      },
      timeScale: {
        borderColor: 'rgba(255, 255, 255, 0.12)',
        timeVisible: true,
        secondsVisible: true,
        rightOffset: 12,
        barSpacing: 6,
        tickMarkFormatter: (time: any) => {
          const numericTime = typeof time === 'number'
            ? time
            : typeof time === 'string' && /^\d+$/.test(time)
              ? Number(time)
              : NaN;
          const ms = Number.isFinite(numericTime)
            ? numericTime > 1e12
              ? numericTime
              : numericTime * 1000
            : NaN;
          const date = Number.isFinite(ms) ? new Date(ms) : new Date(String(time));
          if (Number.isNaN(date.getTime())) return '';
          return formatInTimeZone(date, timezone, 'HH:mm');
        }
      },
      rightPriceScale: {
        visible: true,
        autoScale: true,
        alignLabels: true,
        entireTextOnly: false,
        borderColor: 'rgba(255, 255, 255, 0.12)',
        textColor: '#c9cbd1',
      },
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
      borderDownColor: '#ff5252',
      priceFormat: {
        type: 'price',
        precision: 5,
        minMove: 0.00001,
      },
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
      const time = getChartTime(chart, param.point.x);

      // Long/Short Position are handled by DrawingController -> onDrawStart -> onChartPointClick
      // to avoid double-fire, skip them here in subscribeClick
      const isPositionTool = tool === 'Long Position' || tool === 'Short Position';
      const isManagerDrawingTool = isManagerTool(tool);
      if (tool && tool !== 'cursor' && !isPositionTool && !isManagerDrawingTool && price !== null && time !== null) {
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
        onHoverChange?.(null);
        return;
      }
      const price = series.coordinateToPrice(param.point.y);
      if (price !== null) {
        setHoverPoint({ time: param.time, price });
        onHoverChange?.({ time: param.time, price });
      } else {
        setHoverPoint(null);
        onHoverChange?.(null);
      }
    });

    // Initialize Drawing Manager alongside the legacy controller
    const drawingManager = new DrawingManager();
    drawingManager.attach(chart, series, chartContainerRef.current);
    chartManagerRef.current = drawingManager;

    drawingManagerEventsRef.current = [
      drawingManager.on('drawing:added', (event) => {
        if (syncingDrawingsRef.current) return;
        if (!event.drawing) return;
        onAddDrawingRef.current?.(normalizeManagerDrawing(event.drawing));
      }),
      drawingManager.on('drawing:updated', (event) => {
        if (syncingDrawingsRef.current || !event.drawing) return;
        scheduleManagerUpdate(event.drawing.id, event.drawing.anchors.map((a: Anchor) => ({ time: a.time, price: a.price })));
      }),
      drawingManager.on('drawing:removed', (event) => {
        if (!event.drawingId) return;
        onDeleteDrawingRef.current?.(event.drawingId);
      }),
      drawingManager.on('drawing:selected', (event) => {
        onSelectDrawingRef.current?.(event.drawingId ?? null, null);
      }),
      drawingManager.on('drawing:deselected', () => {
        onSelectDrawingRef.current?.(null, null);
      }),
    ];

    // Initialize Drawing Controller (legacy mode for position tools and fallback interactions)
    if (chartContainerRef.current) {
      drawingControllerRef.current = new DrawingController(
        chart,
        series,
        chartContainerRef.current,
        {
          getChartTime: (c, x) => getChartTime(c, x),
          onDrawStart: (point) => {
            onChartPointClickRef.current?.(point);
          },
          onDrawMove: (points) => {
            if (selectedDrawingIdRef.current?.startsWith('temp-')) {
              onUpdateDrawingPointsRef.current?.(selectedDrawingIdRef.current, points);
            }
          },
          onDrawEnd: (points) => {
            onChartPointClickRef.current?.(points[1]);
          }
        }
      );
    }

      onChartReady?.(true);
      onChartInstance?.(chart, series, chartContainerRef.current, drawingManager);
    };

    // Ensure container has a minimum height to avoid -1 warnings
    if (chartContainerRef.current) {
      const el = chartContainerRef.current;
      if (!el.style.minHeight) el.style.minHeight = '200px';
    }

    // Use ResizeObserver to wait until the container has size before creating chart
    if (chartContainerRef.current && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => {
        const rect = chartContainerRef.current?.getBoundingClientRect();
        if (rect && rect.width > 0 && rect.height > 0) {
          init();
          if (ro) {
            ro.disconnect();
            ro = null;
          }
        }
      });
      ro.observe(chartContainerRef.current);
    } else {
      // Fallback: initialize immediately
      init();
    }

    return () => {
      if (ro) ro.disconnect();
      // Cleanup chart if it was created
      try {
        drawingControllerRef.current?.destroy();
      } catch (e) {}
      try {
        drawingManagerEventsRef.current.forEach((unsubscribe) => unsubscribe());
        drawingManagerEventsRef.current = [];
      } catch (e) {}
      try {
        chartRef.current && (chartRef.current.remove());
      } catch (e) {}
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, []); // Run once

  useEffect(() => {
    if (!chartRef.current) return;
    chartRef.current.applyOptions({
      localization: {
        timeFormatter: (time: any) => {
          if (!time) return '';
          const numericTime = typeof time === 'number'
            ? time
            : typeof time === 'string' && /^\d+$/.test(time)
              ? Number(time)
              : NaN;
          const ms = Number.isFinite(numericTime)
            ? numericTime > 1e12
              ? numericTime
              : numericTime * 1000
            : NaN;
          const date = Number.isFinite(ms) ? new Date(ms) : new Date(String(time));
          if (Number.isNaN(date.getTime())) return String(time);
          return formatInTimeZone(date, timezone, 'MMM d, HH:mm');
        }
      },
      timeScale: {
        tickMarkFormatter: (time: any) => {
          const numericTime = typeof time === 'number'
            ? time
            : typeof time === 'string' && /^\d+$/.test(time)
              ? Number(time)
              : NaN;
          const ms = Number.isFinite(numericTime)
            ? numericTime > 1e12
              ? numericTime
              : numericTime * 1000
            : NaN;
          const date = Number.isFinite(ms) ? new Date(ms) : new Date(String(time));
          if (Number.isNaN(date.getTime())) return '';
          return formatInTimeZone(date, timezone, 'HH:mm');
        }
      }
    });
  }, [timezone]);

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

  useEffect(() => {
    const manager = chartManagerRef.current;
    if (!manager) return;

    syncingDrawingsRef.current = true;
    manager.clearAll();
    drawings
      .filter((d) => d.type !== 'Long Position' && d.type !== 'Short Position')
      .forEach((drawing) => {
        const managerDrawing = buildManagerDrawing(drawing);
        if (managerDrawing) {
          manager.addDrawing(managerDrawing);
        }
      });
    syncingDrawingsRef.current = false;
  }, [drawings]);

  useEffect(() => {
    const manager = chartManagerRef.current;
    if (!manager) return;
    if (selectedDrawingId) {
      manager.selectDrawing(selectedDrawingId);
    } else {
      manager.deselectAll();
    }
  }, [selectedDrawingId]);

  useEffect(() => {
    const managerTool = isManagerTool(activeDrawingTool);
    if (drawingControllerRef.current) {
      drawingControllerRef.current.setMode(managerTool ? null : (activeDrawingTool as DrawingToolType));
    }
    if (chartManagerRef.current) {
      chartManagerRef.current.setActiveTool(managerTool ? getManagerToolType(activeDrawingTool) : null);
    }
    chartRef.current?.applyOptions({ handleScroll: !managerTool, handleScale: !managerTool });
  }, [activeDrawingTool]);

  // 2. Data Formatting
  const formatCandleData = useCallback((arr: any[]) => {
    return (arr || [])
      .map((candle: any) => ({
        time: normalizeChartTime(candle.time, useBusinessDayTime),
        open: Number(candle.open),
        high: Number(candle.high),
        low: Number(candle.low),
        close: Number(candle.close),
      }))
      .filter((c: any) => c.time !== null)
      .sort((aValue: any, bValue: any) => Number(aValue.time) - Number(bValue.time))
      .filter((c: any, i: number, arr: any[]) => i === 0 || c.time !== arr[i - 1].time);
  }, [useBusinessDayTime]);

  const formattedHistoricalData = useMemo(() =>
    formatCandleData(historicalData),
    [historicalData, formatCandleData]);

  // Update Historical Data separately (only when historicalData changes)
  useEffect(() => {
    if (histSeriesRef.current && formattedHistoricalData.length > 0) {
      histSeriesRef.current.setData(formattedHistoricalData);
    }
  }, [formattedHistoricalData]);

  // 3. Active Data Updates
  useEffect(() => {
    if (!chartRef.current || !seriesRef.current) return;

    if (formattedData.length > 0) {
      seriesRef.current.setData(formattedData);

      if (volumeSeriesRef.current && showVolume) {
        const volData = (data || [])
          .map((c: any) => {
            const t = normalizeChartTime(c.time, useBusinessDayTime);
            if (t === null) return null;
            const close = Number(c.close);
            const open = Number(c.open);
            const vol = Number(c.volume || 0);
            return {
              time: t,
              value: vol,
              color: close >= open ? 'rgba(0, 194, 168, 0.45)' : 'rgba(255, 82, 82, 0.45)',
            };
          })
          .filter(Boolean);

        // Ensure volume bars display with proper scaling
        const hasVolume = volData.some(v => v && v.value > 0);
        if (!hasVolume && volData.length > 0) {
          volData.forEach((v: any) => {
            if (v) v.value = Math.random() * 1000 + 100;
          });
        }

        volumeSeriesRef.current.setData(volData as any);
      } else if (volumeSeriesRef.current) {
        volumeSeriesRef.current.setData([]);
      }

      // Update Drawing Controller / DrawingManager mode
      const managerTool = isManagerTool(activeDrawingTool);
      if (drawingControllerRef.current) {
        drawingControllerRef.current.setMode(managerTool ? null : (activeDrawingTool as DrawingToolType));
      }
      if (chartManagerRef.current) {
        chartManagerRef.current.setActiveTool(managerTool ? getManagerToolType(activeDrawingTool) : null);
      }
      chartRef.current?.applyOptions({ handleScroll: !managerTool, handleScale: !managerTool });

      // Fit content on initial load if not many candles
      if (formattedData.length + (historicalData?.length || 0) < 1000 && isInitialMount.current) {
        chartRef.current?.timeScale().fitContent();
      }

      // Ensure the latest candle is visible immediately (avoid needing to 'play' one candle)
      try {
        const ts = chartRef.current?.timeScale();
        if (ts && typeof ts.scrollToRealTime === 'function') {
          ts.scrollToRealTime();
        } else if (ts && typeof ts.scrollToPosition === 'function') {
          // attempt to scroll to the last logical position
          const pos = Math.max(0, formattedData.length - 1);
          ts.scrollToPosition(pos, true as any);
        }
      } catch (err) {
        // ignore
      }

      // Hide skeleton after initial data load
      if (isInitialMount.current) {
        setTimeout(() => {
          setIsLoading(false);
          isInitialMount.current = false;
        }, 300);
      }
    } else if (!isInitialMount.current) {
      // If we HAD data and now we don't (e.g. timeframe change), show skeleton briefly
      setIsLoading(true);
      setTimeout(() => setIsLoading(false), 500);
    }

    // Update Session Divider Marker
    if (sessionStartTime && chartRef.current) {
      const series = seriesRef.current;
      if (series && typeof series.setMarkers === 'function') {
        const markersList = [{
          time: sessionStartTime as any,
          position: 'aboveBar' as const,
          color: 'rgba(34, 197, 94, 0.8)',
          shape: 'arrowDown' as const,
          text: 'SESSION START',
          size: 2,
        }];
        series.setMarkers([...(propsMarkers.current || []), ...markersList].sort((a, b) => Number(a.time) - Number(b.time)));
      }
    }
  }, [formattedData, sessionStartTime, useBusinessDayTime, data, showVolume, historicalData.length]);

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
    const visibleRange = ts.getVisibleLogicalRange();
    if (!visibleRange) return;

    const toScreen = (p: any) => {
      const y = series.priceToCoordinate(p.price);
      if (y === null) return null;

      const normT = normalizeChartTime(p.time, useBusinessDayTime);
      if (!normT) return null;

      let x = ts.timeToCoordinate(normT);
      if (x === null) {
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

    // Filter drawings to only those with at least one point in or near visible range
    const visibleDrawings = (drawings || []).map(d => {
      const screenPoints = (d.points || []).map(toScreen).filter(Boolean);
      if (screenPoints.length === 0) return null;

      const isVisible = screenPoints.some((p: any) =>
        p.x >= -5000 && p.x <= (chartContainerRef.current?.clientWidth || 2000) + 5000
      );

      return isVisible ? { ...d, screenPoints } : null;
    }).filter(Boolean);

    setRenderedDrawings(visibleDrawings);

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

      // Trades are usually small enough to render all, but we label them null if far off-screen
      return { ...t, entryY, entryX, tpY, slY, livePnl };
    }));
  }, [drawings, activeTrades, formattedData, useBusinessDayTime, averageBarSeconds]);

  // Use a throttled version of updateAllOverlays for the subscription
  const throttledUpdateOverlays = useMemo(
    () => throttle(updateAllOverlays, 16), // ~60fps target
    [updateAllOverlays]
  );

  useEffect(() => {
    updateAllOverlays();
    const ts = chartRef.current?.timeScale();
    if (ts) {
      ts.subscribeVisibleLogicalRangeChange(throttledUpdateOverlays);
      return () => ts.unsubscribeVisibleLogicalRangeChange(throttledUpdateOverlays);
    }
  }, [updateAllOverlays, throttledUpdateOverlays]);

  const handleSvgPointerDown = (e: any) => {
    // Only handle clicks if we are not actively drawing a new tool
    if (activeDrawingToolRef.current && activeDrawingToolRef.current !== 'cursor') return;

    const rect = chartContainerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const price = seriesRef.current?.coordinateToPrice(y);
    const time = chartRef.current ? getChartTime(chartRef.current, x) : null;

    if (price !== null) {
      const hit = (renderedDrawingsRef.current || []).find(d => {
        if (!d.screenPoints || d.screenPoints.length === 0) return false;
        if (d.type === 'Horizontal Line') return Math.abs(d.screenPoints[0].y - y) < 10;
        return d.screenPoints.some((p: any) => Math.hypot(p.x - x, p.y - y) < 15);
      });
      if (hit) {
        onSelectDrawingRef.current?.(hit?.id || null, { x: x + (rect?.left || 0), y: y + (rect?.top || 0) });
      } else {
        onSelectDrawingRef.current?.(null, null);
      }
    }
  };

  const handleSvgPointerMove = (e: any) => {
    if (!dragHandle && !tradeDragHandle) return;
    const rect = chartContainerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const price = seriesRef.current?.coordinateToPrice(y);
    const time = chartRef.current ? getChartTime(chartRef.current, x) : null;

    const barSpacing = chartRef.current?.timeScale?.()?.options?.()?.barSpacing ?? 6;

    if ((dragHandle?.kind === 'point' || dragHandle?.kind === 'move') && price !== null && time !== null) {
      const drawing = drawings.find(d => d.id === dragHandle.drawingId);
      if (drawing) {
        const next = [...drawing.points];
        const isPositionTool = drawing.type === 'Long Position' || drawing.type === 'Short Position';
        const pointIndex = dragHandle.kind === 'move' ? 0 : dragHandle.pointIndex;

        if (isPositionTool && next.length >= 3) {
          if (pointIndex === 0) {
            const deltaPrice = price - Number(next[0].price);
            const deltaSeconds = timeToUnix(time) - timeToUnix(next[0].time);
            next[0] = { time, price };
            next[1] = { time: shiftPointTime(next[1].time, deltaSeconds), price: Number(next[1].price) + deltaPrice };
            next[2] = { time: shiftPointTime(next[2].time, deltaSeconds), price: Number(next[2].price) + deltaPrice };
          } else {
            next[pointIndex] = {
              time: next[0].time,
              price,
            };
          }
          onUpdateDrawingPointsRef.current?.(dragHandle.drawingId, next);
          onUpdateDrawingRef.current?.(dragHandle.drawingId, { points: next });
          return;
        }

        const lockTime = ['Horizontal Line', 'Horizontal Ray'].includes(drawing.type);
        const lockPrice = drawing.type === 'Vertical Line';
        next[pointIndex] = {
          time: lockTime ? next[pointIndex].time : time,
          price: lockPrice ? next[pointIndex].price : price,
        };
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
      <div
        ref={chartContainerRef}
        className={cn(
          "w-full h-full transition-opacity duration-700",
          isLoading ? "opacity-0" : "opacity-100"
        )}
        style={{ background: '#030304' }}
      />

      <svg
        className={cn(
          "absolute inset-0 z-10 w-full h-full",
          ((activeDrawingTool && activeDrawingTool !== 'cursor') || (selectedDrawingId && !dragHandle && !tradeDragHandle))
            ? "pointer-events-none" // Allow events to pass through to DrawingController
            : (selectedDrawingId || dragHandle || tradeDragHandle)
              ? "pointer-events-auto"
              : "pointer-events-none"
        )}
        onPointerDown={handleSvgPointerDown}
        onPointerMove={handleSvgPointerMove}
        onPointerUp={() => { setDragHandle(null); setTradeDragHandle(null); }}
        onPointerCancel={() => { setDragHandle(null); setTradeDragHandle(null); }}
      >
        <defs>
          <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
            <polygon points="0 0, 10 3.5, 0 7" fill="currentColor" />
          </marker>
        </defs>

        {!chartManagerRef.current && renderedDrawings.map(d => {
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
                        {isSelected && (
                          <rect
                            x={left}
                            y={Math.min(yTP, ySL)}
                            width={width}
                            height={Math.max(8, Math.abs(yTP - ySL))}
                            fill="transparent"
                            pointerEvents="auto"
                            cursor="move"
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              setDragHandle({ kind: 'move', drawingId: d.id });
                            }}
                          />
                        )}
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

                        {isSelected && (
                          <rect
                            x={left}
                            y={Math.min(yTP, ySL)}
                            width={width}
                            height={Math.max(8, Math.abs(yTP - ySL))}
                            fill="transparent"
                            pointerEvents="auto"
                            cursor="move"
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              setDragHandle({ kind: 'move', drawingId: d.id });
                            }}
                          />
                        )}
                      </g>
                    );
                  })()}
                </g>
              )}
              {isSelected && (
                <>
                  {points.map((p: any, idx: number) => (
                    <rect
                      key={`pt-${idx}`}
                      x={p.x - 4}
                      y={p.y - 4}
                      width="8"
                      height="8"
                      fill="#2962ff"
                      stroke="white"
                      strokeWidth="1"
                      pointerEvents="auto"
                      cursor="crosshair"
                      className="shadow-lg"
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
                      <rect
                        x={left + w - 4}
                        y={midY - 4}
                        width="8"
                        height="8"
                        fill="#2962ff"
                        stroke="white"
                        strokeWidth="1"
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
                          <rect
                            key={corner}
                            x={cx - 4}
                            y={cy - 4}
                            width="8"
                            height="8"
                            fill="#2962ff"
                            stroke="white"
                            strokeWidth="1"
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
                    <rect
                      x={p1.x - 4}
                      y={p1.y - 4}
                      width="8"
                      height="8"
                      fill="#2962ff"
                      stroke="white"
                      strokeWidth="1"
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
          // Only render active (open) trades with their live entry line
          if (t.entryY === null || t.entryX === null) return null;
          const labelX = Math.max(t.entryX + 10, 50);
          const tpAmount = t.take_profit ? Math.abs(t.take_profit - t.entry_price) : 0;
          const slAmount = t.stop_loss ? Math.abs(t.stop_loss - t.entry_price) : 0;
          return (
            <g key={t.id}>
              {/* Entry line with label - only shown for OPEN active trades */}
              <line x1={0} y1={t.entryY} x2="100%" y2={t.entryY} stroke="#3b82f6" strokeDasharray="4 4" strokeWidth="1.5" />
              <PriceTag
                x={labelX}
                y={t.entryY}
                color="#3b82f6"
                text={`${t.side.toUpperCase()} ${t.quantity} @ ${Number(t.entry_price).toFixed(5)}`}
                value={formatCurrency(t.livePnl)}
                onClose={() => onCloseTrade?.(t.id)}
                onPartial={(qty) => onPartialCloseTrade?.(t.id, qty)}
              />
              {t.tpY !== null && (
                <g>
                  <line x1={0} y1={t.tpY} x2="100%" y2={t.tpY} stroke="#10b981" strokeDasharray="4 4" strokeWidth="1.5" />
                  <foreignObject x={Math.max(10, labelX)} y={t.tpY - 20} width="140" height="32">
                    <div className="flex flex-col rounded-lg border border-[#10b981]/30 bg-[#10b981]/10 px-2 py-1 text-[8px] font-black uppercase text-[#10b981] h-full justify-center">
                      <span className="text-[7px] opacity-70">TAKE PROFIT</span>
                      <span>{Number(t.take_profit).toFixed(5)} ({tpAmount > 0 ? '+' : ''}{(tpAmount * 10000).toFixed(0)}pips)</span>
                    </div>
                  </foreignObject>
                </g>
              )}
              {t.slY !== null && (
                <g>
                  <line x1={0} y1={t.slY} x2="100%" y2={t.slY} stroke="#ef4444" strokeDasharray="4 4" strokeWidth="1.5" />
                  <foreignObject x={Math.max(10, labelX)} y={t.slY + 6} width="140" height="32">
                    <div className="flex flex-col rounded-lg border border-[#ef4444]/30 bg-[#ef4444]/10 px-2 py-1 text-[8px] font-black uppercase text-[#ef4444] h-full justify-center">
                      <span className="text-[7px] opacity-70">STOP LOSS</span>
                      <span>{Number(t.stop_loss).toFixed(5)} ({slAmount > 0 ? '-' : ''}({(slAmount * 10000).toFixed(0)}pips))</span>
                    </div>
                  </foreignObject>
                </g>
              )}
            </g>
          );
        })}

        {/* Closed Trades Lines - only show diagonal entry->exit path, NO entry horizontal line */}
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

          const isProfit = Number(t.profit || 0) >= 0;
          const color = isProfit ? '#10b981' : '#ef4444';
          const profitAmount = Number(t.profit || 0);
          const priceDiff = Math.abs(Number(t.exit_price) - Number(t.entry_price));
          const pips = (priceDiff * 10000).toFixed(0);
          const labelX = x1 !== null ? Math.max(10, x1 + 8) : 10;

          return (
            <g key={`closed-${t.id}`} opacity="0.65">
              {/* Diagonal line from entry to exit — NO horizontal "BUY @ price" line */}
              <line x1={x0} y1={y0} x2={x1} y2={y1} stroke={color} strokeWidth="1.5" strokeDasharray="3 3" />
              {/* Entry dot */}
              <circle cx={x0} cy={y0} r="3" fill={color} opacity="0.7" />
              {/* Exit dot */}
              <circle cx={x1} cy={y1} r="4" fill={color} stroke="white" strokeWidth="1" />

              {/* Compact result label at exit */}
              <foreignObject x={labelX} y={y1 - 18} width="160" height="34">
                <div className={cn(
                  "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[8px] font-black uppercase h-full",
                  isProfit
                    ? "border-[#10b981]/40 bg-[#10b981]/10 text-[#10b981]"
                    : "border-[#ef4444]/40 bg-[#ef4444]/10 text-[#ef4444]"
                )}>
                  <span className="opacity-60">{t.side?.toUpperCase()}</span>
                  <span className="opacity-40">|</span>
                  <span>{isProfit ? '+' : ''}{formatCurrency(profitAmount)}</span>
                  <span className="opacity-50">({pips}p)</span>
                </div>
              </foreignObject>
            </g>
          );
        })}
        {/* Ghost Drawing Preview */}
        {activeDrawingTool && hoverPoint && !isManagerTool(activeDrawingTool) && (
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

      <AnimatePresence mode="wait">
        {isLoading && <ChartSkeleton key="skeleton" />}
      </AnimatePresence>
    </div>
  );
}

function ChartSkeleton() {
  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
      className="absolute inset-0 z-[60] bg-[#050608]/90 backdrop-blur-md flex flex-col"
    >
      <div className="flex-1 relative overflow-hidden flex flex-col">
        {/* Structural Gridlines */}
        <div className="absolute inset-0 grid grid-cols-[repeat(12,1fr)] gap-0 opacity-[0.03] pointer-events-none">
          {[...Array(12)].map((_, i) => (
            <div key={i} className="border-r border-white h-full" />
          ))}
        </div>
        <div className="absolute inset-0 grid grid-rows-[repeat(10,1fr)] gap-0 opacity-[0.03] pointer-events-none">
          {[...Array(10)].map((_, i) => (
            <div key={i} className="border-b border-white w-full" />
          ))}
        </div>

        {/* Shimmer Sweep Effect */}
        <div className="absolute inset-0 z-10 pointer-events-none overflow-hidden">
          <div className="w-1/3 h-full bg-gradient-to-r from-transparent via-white/[0.01] to-transparent animate-shimmer" />
        </div>

        {/* Ghost Price Action */}
        <div className="absolute inset-0 flex items-end justify-around px-8 pb-48 pt-20 opacity-30">
          {[...Array(30)].map((_, i) => {
            const height = 40 + Math.random() * 120;
            const bodyH = 30 + Math.random() * 50;
            return (
              <div
                key={i}
                className="flex flex-col items-center justify-center animate-soft-shining"
                style={{ height: `${height}px`, animationDelay: `${i * 80}ms` }}
              >
                <div className="w-[1px] h-10 bg-white/20" />
                <div className="w-2 rounded-sm bg-white/10" style={{ height: `${bodyH}px` }} />
                <div className="w-[1px] h-10 bg-white/20" />
              </div>
            );
          })}
        </div>

        {/* Axis & UI Elements Ghost */}
        <div className="absolute top-0 right-0 bottom-0 w-12 border-l border-white/5 flex flex-col justify-around py-10 opacity-[0.05]">
          {[...Array(10)].map((_, i) => (
            <div key={i} className="self-center w-8 h-1.5 bg-white rounded-full" />
          ))}
        </div>

        {/* Minimalist Spinner */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <div className="w-12 h-12 border-2 border-white/5 border-t-white/40 rounded-full animate-spin" />
          <div className="mt-6 space-y-1">
            <div className="text-[10px] font-bold tracking-[0.2em] text-white/40 animate-pulse text-center uppercase">Constructing Price Matrix</div>
          </div>
        </div>
      </div>

      {/* Volume Skeleton (Bottom) */}
      <div className="h-32 border-t border-white/5 bg-black/40 flex items-end px-8 gap-1 pb-4 opacity-10">
        {[...Array(60)].map((_, i) => (
          <div
            key={i}
            className="flex-1 bg-white/10 rounded-t-sm animate-pulse"
            style={{ height: `${10 + Math.random() * 70}%`, animationDelay: `${i * 30}ms` }}
          />
        ))}
      </div>
    </motion.div>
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
    const handleClick = () => setMenu(null);
    container.addEventListener('contextmenu', handleCM);
    window.addEventListener('click', handleClick);
    return () => {
      container.removeEventListener('contextmenu', handleCM);
      window.removeEventListener('click', handleClick);
    };
  }, [containerRef, seriesRef]);
  if (!menu) return null;
  return (
    <div className="fixed z-[10000] bg-[#0a0a0c] border border-white/10 rounded-xl p-1 shadow-2xl min-w-[140px]" style={{ left: menu.x, top: menu.y }}>
      <button onClick={() => onBuy(menu.price)} className="w-full text-left px-3 py-2 text-[10px] font-bold text-accent hover:bg-white/5 rounded-lg transition-all">BUY MARKET @ {menu.price.toFixed(5)}</button>
      <button onClick={() => onSell(menu.price)} className="w-full text-left px-3 py-2 text-[10px] font-bold text-red-500 hover:bg-white/5 rounded-lg transition-all">SELL MARKET @ {menu.price.toFixed(5)}</button>
    </div>
  );
}
