import React, { useState, useRef, useEffect, useCallback, useRef as useRef2 } from 'react';
import { IChartApi, ISeriesApi } from 'lightweight-charts';
import { DrawingToolbar } from './DrawingToolbar';
import ChartView from './Backtesting/ChartView';
import BacktestAnalytics from './BacktestAnalytics';
import { ReplayControls } from './ReplayControls';
import { SessionBoxOverlay } from './SessionBoxOverlay';
import { PositionToolOverlay } from './PositionToolOverlay';
import { DrawingEditToolbar } from './DrawingEditToolbar';
import { StarFavoriteButton } from './StarFavoriteButton';
import { LeftSidebar } from './LeftSidebar';
import { addPreviousDailyLevels } from '../lib/previousDailyLevels';

interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

interface Drawing {
  id: string;
  type: string;
  color?: string;
  fontSize?: number;
  locked?: boolean;
  screenY?: number;
}

interface PositionTool {
  id: string;
  direction: 'buy' | 'sell';
  entry: number;
  tp: number;
  sl: number;
  qty: number;
  currentPrice: number;
  symbol: string;
}

interface BacktestChartPageProps {
  sessionId: string;
  symbol: string;
  candles: Candle[];
  positionTools?: PositionTool[];
  drawings?: Drawing[];
  trades?: any[];
  equityData?: { date: string; value: number }[];
  initialBalance?: number;
  onDrawingSelect?: (drawingId: string | null, position: { x: number; y: number } | null) => void;
  onDrawingUpdate?: (drawingId: string, updates: Partial<Drawing>) => void;
  onDrawingDelete?: (drawingId: string) => void;
  onPositionClose?: (toolId: string) => void;
  onPositionModify?: (toolId: string, updates: Partial<PositionTool>) => void;
}

export function BacktestChartPage({
  sessionId,
  symbol,
  candles,
  positionTools = [],
  drawings = [],
  trades = [],
  equityData = [],
  initialBalance = 10000,
  onDrawingSelect,
  onDrawingUpdate,
  onDrawingDelete,
  onPositionClose,
  onPositionModify,
}: BacktestChartPageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<any> | null>(null);

  const [activeTool, setActiveTool] = useState('cursor');
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [currentTF, setCurrentTF] = useState('1m');
  const [autoScroll, setAutoScroll] = useState(true);
  const [selectedDrawing, setSelectedDrawing] = useState<Drawing | null>(null);
  const [sessionBalance, setSessionBalance] = useState(10000);
  const [realizedPnl, setRealizedPnl] = useState(0);
  const [unrealizedPnl, setUnrealizedPnl] = useState(0);
  const [openTrades, setOpenTrades] = useState(0);
  const [quickLot, setQuickLot] = useState(1);
  const [bottomTab, setBottomTab] = useState('analytics');

  // Update chart reference and initialize previous daily levels when series changes
  useEffect(() => {
    if (seriesRef.current && candles.length > 0) {
      try {
        addPreviousDailyLevels(chartRef.current!, candles, seriesRef.current);
      } catch (err) {
        console.error('Failed to add previous daily levels:', err);
      }
    }
  }, [candles]);

  const handlePlayClick = useCallback(() => {
    setIsPlaying(true);
  }, []);

  const handlePauseClick = useCallback(() => {
    setIsPlaying(false);
  }, []);

  const handleBackClick = useCallback(() => {
    // Previous bar logic
  }, []);

  const handleForwardClick = useCallback(() => {
    // Next bar logic
  }, []);

  const handleSpeedChange = useCallback((newSpeed: number) => {
    setSpeed(newSpeed);
  }, []);

  const handleTFChange = useCallback((tf: string) => {
    setCurrentTF(tf);
  }, []);

  const handleDrawingDelete = useCallback(() => {
    if (selectedDrawing && onDrawingDelete) {
      onDrawingDelete(selectedDrawing.id);
      setSelectedDrawing(null);
    }
  }, [selectedDrawing, onDrawingDelete]);

  const handleDrawingUpdate = useCallback(
    (updated: Drawing) => {
      setSelectedDrawing(updated);
      if (onDrawingUpdate) {
        onDrawingUpdate(updated.id, updated);
      }
    },
    [onDrawingUpdate]
  );

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        background: '#0d0d0d',
        overflow: 'hidden',
      }}
    >
      {/* TOP BAR — drawing tools center, replay right */}
      <div
        style={{
          height: 48,
          borderBottom: '1px solid #1f2937',
          display: 'flex',
          alignItems: 'center',
          padding: '0 12px',
          gap: 12,
          flexShrink: 0,
        }}
      >
        {/* Left: symbol info */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ color: '#fff', fontWeight: 700, fontSize: 14 }}>
            {symbol} / {symbol === 'XAUUSD' ? 'GOLD' : symbol}
          </span>
          <span style={{ color: '#6b7280', fontSize: 11 }}>
            {currentTF} · BACKTEST
          </span>
        </div>

        {/* TF buttons */}
        <div style={{ display: 'flex', gap: 2 }}>
          {['1m', '5m', '15m', '1h', '4h'].map((tf) => (
            <button
              key={tf}
              onClick={() => handleTFChange(tf)}
              style={{
                padding: '4px 10px',
                borderRadius: 5,
                border: 'none',
                cursor: 'pointer',
                background: currentTF === tf ? '#fff' : 'transparent',
                color: currentTF === tf ? '#000' : '#6b7280',
                fontWeight: 700,
                fontSize: 12,
              }}
            >
              {tf}
            </button>
          ))}
        </div>

        {/* CENTER: Drawing tools toolbar */}
        <div style={{ flex: 1, display: 'flex', justifyContent: 'center' }}>
          <DrawingToolbar activeTool={activeTool} onChange={setActiveTool} />
        </div>

        {/* RIGHT: Replay controls */}
        <ReplayControls
          isPlaying={isPlaying}
          speed={speed}
          timeframe={currentTF}
          onPlay={handlePlayClick}
          onPause={handlePauseClick}
          onBack={handleBackClick}
          onForward={handleForwardClick}
          onSpeedChange={handleSpeedChange}
          onTFChange={handleTFChange}
          isAutoScrollOn={autoScroll}
          onAutoScrollToggle={() => setAutoScroll((p) => !p)}
        />
      </div>

      {/* MAIN AREA */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        {/* LEFT sidebar — drawing tools */}
        <LeftSidebar activeTool={activeTool} onChange={setActiveTool} />

        {/* CHART + overlays */}
        <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
          <ChartView
            data={candles}
            historicalData={[]}
            equityCurve={[]}
            drawings={drawings}
            markers={[]}
            height={'100%'}
            activeDrawingTool={activeTool}
            onChartPointClick={(p) => {
              // route chart clicks to parent's handlers
              // for one-click placement tools (positions) we may treat as buy/sell
              // simple behavior: if tool is Long/Short, call onPositionModify or onPositionClose as needed
              console.log('chart click', p);
            }}
            onChartReady={() => {}}
            onChartInstance={(chart, series, container) => {
              chartRef.current = chart as any;
              seriesRef.current = series as any;
              if (containerRef && containerRef.current == null && container) containerRef.current = container as HTMLDivElement;
            }}
            onSelectDrawing={(id, pos) => {
              setSelectedDrawing(drawings.find(d => d.id === id) as any);
            }}
            onAddDrawing={(d) => {
              onDrawingUpdate?.(d.id || `drawing-${Date.now()}`, d as any);
            }}
            onDeleteDrawing={(id) => {
              onDrawingDelete?.(id as string);
            }}
            onUpdateDrawingPoints={(id, points) => {
              onDrawingUpdate?.(id, { points } as any);
            }}
            onUpdateDrawing={(id, updates) => {
              onDrawingUpdate?.(id, updates as any);
            }}
            onHoverChange={() => {}}
          />

          <SessionBoxOverlay chart={chartRef.current} sessions={[]} candles={candles} />
          <PositionToolOverlay chart={chartRef.current} tools={positionTools} onClose={(toolId) => { if (onPositionClose) onPositionClose(toolId); }} onModify={(toolId, updates) => { if (onPositionModify) onPositionModify(toolId, updates); }} />

          {selectedDrawing && (
            <DrawingEditToolbar drawing={selectedDrawing} chart={chartRef.current} onChange={handleDrawingUpdate} onDelete={handleDrawingDelete} />
          )}

          <StarFavoriteButton sessionId={sessionId} />
        </div>

        {/* RIGHT sidebar — vertical tabs */}
        <div
          style={{
            width: 36,
            background: '#0d0d0d',
            borderLeft: '1px solid #1f2937',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            paddingTop: 8,
            gap: 4,
          }}
        >
          {[
            { icon: '⊙', label: 'Order' },
            { icon: '→', label: 'Go to' },
            { icon: '📰', label: 'News' },
            { icon: '📓', label: 'Journal' },
          ].map((item) => (
            <button
              key={item.label}
              title={item.label}
              style={{
                width: 28,
                height: 28,
                background: 'transparent',
                border: 'none',
                color: '#6b7280',
                cursor: 'pointer',
                borderRadius: 6,
                fontSize: 14,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <span>{item.icon}</span>
              <span style={{ fontSize: 8, color: '#4b5563', marginTop: 2 }}>
                {item.label}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Analytics panel (above bottom bar) */}
      {bottomTab === 'analytics' && (
        <div style={{
          height: 360,
          borderTop: '1px solid #1f2937',
          background: '#070707',
          padding: 16,
          overflow: 'auto',
        }}>
          <BacktestAnalytics trades={trades} equityData={equityData} initialBalance={initialBalance} />
        </div>
      )}

      {/* BOTTOM BAR */}
      <div
        style={{
          height: 48,
          borderTop: '1px solid #1f2937',
          background: '#0d0d0d',
          display: 'flex',
          alignItems: 'center',
          padding: '0 12px',
          gap: 16,
          flexShrink: 0,
        }}
      >
        <button
          onClick={() => {
            /* Buy */
          }}
          style={{
            padding: '6px 14px',
            background: '#26a69a',
            border: 'none',
            borderRadius: 6,
            color: '#fff',
            cursor: 'pointer',
            fontWeight: 600,
            fontSize: 12,
          }}
        >
          ▲ Buy
        </button>

        <button
          onClick={() => {
            /* Sell */
          }}
          style={{
            padding: '6px 14px',
            background: '#ef5350',
            border: 'none',
            borderRadius: 6,
            color: '#fff',
            cursor: 'pointer',
            fontWeight: 600,
            fontSize: 12,
          }}
        >
          ▼ Sell
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ color: '#9ca3af', fontSize: 11 }}>Qty:</span>
          <input
            type="number"
            value={quickLot}
            onChange={(e) => setQuickLot(Number(e.target.value))}
            style={{
              width: 60,
              background: '#1a1a1a',
              border: '1px solid #2a2a2a',
              borderRadius: 4,
              color: '#fff',
              padding: '4px 8px',
              fontSize: 12,
            }}
          />
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 12, marginLeft: 'auto' }}>
          {['analytics', 'balance', 'trades'].map((tab) => (
            <button
              key={tab}
              onClick={() => setBottomTab(tab)}
              style={{
                background: 'none',
                border: 'none',
                color: bottomTab === tab ? '#fff' : '#6b7280',
                cursor: 'pointer',
                fontSize: 12,
                fontWeight: bottomTab === tab ? 600 : 400,
                borderBottom: bottomTab === tab ? '2px solid #3b82f6' : 'none',
                paddingBottom: 2,
              }}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>

        {/* Info */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginLeft: 20 }}>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 10, color: '#6b7280' }}>Balance</div>
            <div style={{ fontSize: 13, color: '#fff', fontWeight: 600 }}>
              ${sessionBalance.toFixed(2)}
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 10, color: '#6b7280' }}>P&L</div>
            <div
              style={{
                fontSize: 13,
                color: realizedPnl >= 0 ? '#26a69a' : '#ef5350',
                fontWeight: 600,
              }}
            >
              ${realizedPnl.toFixed(2)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
