import { useEffect, useRef, useState } from 'react';
import type { CandlestickData, LineData } from 'lightweight-charts';
import { AlertCircle } from 'lucide-react';

interface ChartViewProps {
  data: CandlestickData[];
  equityCurve?: LineData[];
  indicators?: { id: string; type: string; data: LineData[]; color: string }[];
  drawings?: { id: string; type: string; points: any[]; style?: any; text?: string }[];
  markers?: any[];
  height?: number | string;
  activeDrawingTool?: string | null;
  pendingDrawingPoints?: any[];
  onChartPointClick?: (point: { time: any; price: number }) => void;
  onChartReady?: (ready: boolean) => void;
  onChartError?: (message: string) => void;
}

export default function ChartView({
  data,
  equityCurve,
  indicators,
  drawings,
  markers,
  height = 600,
  activeDrawingTool,
  pendingDrawingPoints = [],
  onChartPointClick,
  onChartReady,
  onChartError
}: ChartViewProps) {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<any>(null);
  const candlestickSeriesRef = useRef<any>(null);
  const markerApiRef = useRef<any>(null);
  const chartModuleRef = useRef<typeof import('lightweight-charts') | null>(null);
  const clickHandlerRef = useRef<any>(null);
  const activeDrawingToolRef = useRef(activeDrawingTool);
  const onChartPointClickRef = useRef(onChartPointClick);
  const [chartError, setChartError] = useState<string | null>(null);
  const [renderedDrawings, setRenderedDrawings] = useState<any[]>([]);

  useEffect(() => {
    activeDrawingToolRef.current = activeDrawingTool;
  }, [activeDrawingTool]);

  useEffect(() => {
    onChartPointClickRef.current = onChartPointClick;
  }, [onChartPointClick]);

  useEffect(() => {
    onChartReady?.(false);
    setChartError(null);

    if (!chartContainerRef.current) return;
    if (!data || data.length === 0) {
      setChartError(null);
      return;
    }

    let chart: any = null;
    let cancelled = false;
    let removeResizeListener: (() => void) | null = null;

    const renderChart = async () => {
      try {
        // Wait one animation frame for flex layout to settle so clientHeight is non-zero
        await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
        if (cancelled || !chartContainerRef.current) return;

        let lightweightCharts: typeof import('lightweight-charts');

        try {
          lightweightCharts = chartModuleRef.current || await import('lightweight-charts');
          chartModuleRef.current = lightweightCharts;
        } catch (err) {
          throw new Error('Chart library failed to load');
        }

        if (cancelled || !chartContainerRef.current) return;

        const {
          createChart,
          ColorType,
          CandlestickSeries,
          LineSeries,
          createSeriesMarkers,
        } = lightweightCharts;

        const containerW = chartContainerRef.current.clientWidth || window.innerWidth - 120;
        const containerH = chartContainerRef.current.clientHeight > 20
          ? chartContainerRef.current.clientHeight
          : typeof height === 'number'
            ? height
            : Math.floor(window.innerHeight * 0.65);

        chart = createChart(chartContainerRef.current, {
          layout: {
            background: { type: ColorType.Solid, color: 'transparent' },
            textColor: '#8e9aaf',
          },
          grid: {
            vertLines: { color: 'rgba(255, 255, 255, 0.03)' },
            horzLines: { color: 'rgba(255, 255, 255, 0.03)' },
          },
          width: containerW,
          height: containerH,
          timeScale: {
            borderColor: 'rgba(255, 255, 255, 0.05)',
            timeVisible: true,
          },
        });

        const candlestickSeries = chart.addSeries(CandlestickSeries, {
          upColor: '#10b981',
          downColor: '#ef4444',
          borderVisible: false,
          wickUpColor: '#10b981',
          wickDownColor: '#ef4444',
        });

        candlestickSeries.setData(data);
        candlestickSeriesRef.current = candlestickSeries;

        indicators?.forEach(ind => {
          const series = chart.addSeries(LineSeries, {
            color: ind.color,
            lineWidth: 1,
            title: ind.type,
          });
          series.setData(ind.data);
        });

        if (equityCurve && equityCurve.length > 0) {
          const equitySeries = chart.addSeries(LineSeries, {
            color: '#3b82f6',
            lineWidth: 2,
            priceScaleId: 'left',
            title: 'Equity',
          });
          chart.priceScale('left').applyOptions({
            visible: true,
            borderColor: 'rgba(255, 255, 255, 0.05)',
          });
          equitySeries.setData(equityCurve);
        }

        if (markers && markers.length > 0) {
          markerApiRef.current = createSeriesMarkers(candlestickSeries, markers);
        }

        chart.timeScale().fitContent();
        chartRef.current = chart;
        onChartReady?.(true);

        clickHandlerRef.current = (param: any) => {
          if (!activeDrawingToolRef.current || !param?.point || !param?.time || !candlestickSeriesRef.current) return;
          const price = candlestickSeriesRef.current.coordinateToPrice(param.point.y);
          if (!Number.isFinite(price)) return;
          onChartPointClickRef.current?.({ time: param.time, price });
        };
        chart.subscribeClick(clickHandlerRef.current);

        const handleResize = () => {
          if (chartContainerRef.current && chart) {
            const w = chartContainerRef.current.clientWidth || window.innerWidth - 120;
            const h = chartContainerRef.current.clientHeight > 20
              ? chartContainerRef.current.clientHeight
              : typeof height === 'number'
                ? height
                : Math.floor(window.innerHeight * 0.65);
            chart.applyOptions({ width: w, height: h });
            requestAnimationFrame(updateRenderedDrawings);
          }
        };

        // Immediately correct size in case layout changed since initialization
        handleResize();

        window.addEventListener('resize', handleResize);
        const resizeObserver = new ResizeObserver(handleResize);
        resizeObserver.observe(chartContainerRef.current);
        removeResizeListener = () => {
          window.removeEventListener('resize', handleResize);
          resizeObserver.disconnect();
        };
      } catch (err: any) {
        const message = err?.message || 'Failed to render chart';
        console.error("Failed to render chart:", err);
        setChartError(message);
        onChartError?.(message);
        onChartReady?.(false);
      }
    };

    renderChart();

    return () => {
      cancelled = true;
      removeResizeListener?.();
      if (chart && clickHandlerRef.current) {
        chart.unsubscribeClick(clickHandlerRef.current);
      }
      if (chart) {
        chart.remove();
      }
      chartRef.current = null;
      candlestickSeriesRef.current = null;
      markerApiRef.current = null;
      clickHandlerRef.current = null;
    };
  }, [height]);

  useEffect(() => {
    if (!data || data.length === 0) {
      onChartReady?.(false);
      return;
    }

    try {
      candlestickSeriesRef.current?.setData(data);
      chartRef.current?.timeScale().scrollToRealTime();
      onChartReady?.(Boolean(candlestickSeriesRef.current));
    } catch (err: any) {
      const message = err?.message || 'Failed to update chart candles';
      console.error("Failed to update chart candles:", err);
      setChartError(message);
      onChartError?.(message);
      onChartReady?.(false);
    }
  }, [data, onChartError, onChartReady]);

  useEffect(() => {
    try {
      if (!markerApiRef.current && markers && markers.length > 0 && chartModuleRef.current && candlestickSeriesRef.current) {
        markerApiRef.current = chartModuleRef.current.createSeriesMarkers(candlestickSeriesRef.current, markers);
      } else if (markerApiRef.current) {
        markerApiRef.current.setMarkers(markers || []);
      }
    } catch (err) {
      console.warn('Failed to update chart markers:', err);
    }
  }, [markers]);

  const updateRenderedDrawings = () => {
    const chart = chartRef.current;
    const series = candlestickSeriesRef.current;
    if (!chart || !series) return;

    const toScreenPoint = (point: any) => {
      const y = series.priceToCoordinate(Number(point.price));
      if (y === null || !Number.isFinite(Number(point.price))) return null;

      if (point.time === undefined || point.time === null) {
        return { x: null, y, time: null, price: Number(point.price) };
      }

      try {
        const x = chart.timeScale().timeToCoordinate(point.time);
        if (x === null) return null;
        return { x, y, time: point.time, price: Number(point.price) };
      } catch (err) {
        console.warn('Skipping drawing point with invalid time:', point, err);
        return null;
      }
    };

    const nextDrawings = [...(drawings || []), ...(pendingDrawingPoints.length > 0 ? [{
      id: 'pending',
      type: activeDrawingTool || 'Trend Line',
      points: pendingDrawingPoints,
      style: { color: '#f59e0b', lineWidth: 2 }
    }] : [])]
      .map(drawing => ({
        ...drawing,
        screenPoints: (drawing.points || []).map(toScreenPoint).filter(Boolean)
      }))
      .filter(drawing => {
        if (drawing.type === 'Horizontal Line') return drawing.screenPoints.length > 0;
        return drawing.screenPoints.length >= 2 && drawing.screenPoints.every((point: any) => point.x !== null);
      });

    setRenderedDrawings(nextDrawings);
  };

  useEffect(() => {
    updateRenderedDrawings();
  }, [drawings, pendingDrawingPoints, activeDrawingTool, data]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    const handler = () => requestAnimationFrame(updateRenderedDrawings);
    chart.timeScale().subscribeVisibleLogicalRangeChange(handler);
    return () => chart.timeScale().unsubscribeVisibleLogicalRangeChange(handler);
  }, [drawings, pendingDrawingPoints, activeDrawingTool]);

  if (chartError) {
    return (
      <div className="w-full h-full min-h-0 overflow-hidden border border-red-500/20 bg-red-500/5 flex flex-col items-center justify-center p-10 relative" style={{ display: 'block', position: 'relative' }}>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
           <AlertCircle className="w-10 h-10 text-red-500 mb-4" />
           <h3 className="text-red-500 font-black uppercase tracking-widest text-sm mb-2">Chart Render Failed</h3>
           <p className="text-red-400 text-xs text-center max-w-md">{chartError}</p>
        </div>
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="w-full h-full min-h-0 overflow-hidden border border-white/5 bg-black/40 flex flex-col items-center justify-center p-10 relative" style={{ display: 'block', position: 'relative' }}>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
           <AlertCircle className="w-10 h-10 text-white/20 mb-4" />
           <h3 className="text-white/50 font-black uppercase tracking-widest text-sm">No candles found</h3>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full min-h-0 overflow-hidden bg-[#050608] relative block" style={{ width: '100%', display: 'block', position: 'relative' }}>
      <div ref={chartContainerRef} className={activeDrawingTool ? "cursor-crosshair" : ""} style={{ width: '100%', height: '100%' }} />
      <svg className="absolute inset-0 pointer-events-none" width="100%" height="100%">
        {renderedDrawings.map((drawing) => {
          const color = drawing.style?.color || '#f8fafc';
          const lineWidth = Number(drawing.style?.lineWidth || 2);
          const p0 = drawing.screenPoints[0];
          const p1 = drawing.screenPoints[1];

          if (drawing.type === 'Horizontal Line' && p0) {
            return (
              <g key={drawing.id}>
                <line x1={0} y1={p0.y} x2="100%" y2={p0.y} stroke={color} strokeWidth={lineWidth} strokeDasharray="6 6" />
                {drawing.text && <text x={12} y={p0.y - 8} fill={color} fontSize="11" fontWeight="700">{drawing.text}</text>}
              </g>
            );
          }

          if (drawing.type === 'Rectangle' && p0 && p1) {
            const x = Math.min(p0.x, p1.x);
            const y = Math.min(p0.y, p1.y);
            const width = Math.abs(p1.x - p0.x);
            const rectHeight = Math.abs(p1.y - p0.y);
            return (
              <rect key={drawing.id} x={x} y={y} width={width} height={rectHeight} fill={drawing.style?.fillColor || `${color}22`} stroke={color} strokeWidth={lineWidth} />
            );
          }

          if (p0 && p1) {
            return <line key={drawing.id} x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke={color} strokeWidth={lineWidth} />;
          }

          return null;
        })}
      </svg>
      {activeDrawingTool && (
        <div className="absolute left-1/2 top-4 -translate-x-1/2 bg-black/80 border border-accent/30 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-accent pointer-events-none">
          {activeDrawingTool === 'Horizontal Line' ? 'Click price level' : `Click ${pendingDrawingPoints.length === 0 ? 'first' : 'second'} point`}
        </div>
      )}
    </div>
  );
}
