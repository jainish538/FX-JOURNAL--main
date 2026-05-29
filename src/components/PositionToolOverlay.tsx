import React, { useState, useCallback } from 'react';
import { IChartApi } from 'lightweight-charts';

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

interface PositionToolOverlayProps {
  chart: IChartApi | null;
  tools: PositionTool[];
  onClose: (toolId: string) => void;
  onModify?: (toolId: string, updates: Partial<PositionTool>) => void;
}

export function PositionToolOverlay({
  chart,
  tools,
  onClose,
  onModify,
}: PositionToolOverlayProps) {
  const [dragging, setDragging] = useState<{ toolId: string; type: string } | null>(null);

  const calcCoords = useCallback(
    (tool: PositionTool) => {
      if (!chart) return null;
      const ps = chart.priceScale('right');
      const entryY = ps.priceToCoordinate(tool.entry);
      const tpY = ps.priceToCoordinate(tool.tp);
      const slY = ps.priceToCoordinate(tool.sl);

      if (entryY === null || tpY === null || slY === null) return null;
      return { entryY, tpY, slY };
    },
    [chart]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!dragging || !chart) return;
      const ps = chart.priceScale('right');
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const y = e.clientY - rect.top;
      const price = ps.coordinateToPrice(y);

      if (price !== null && onModify) {
        const tool = tools.find((t) => t.id === dragging.toolId);
        if (tool) {
          if (dragging.type === 'tp') {
            onModify(dragging.toolId, { tp: price });
          } else if (dragging.type === 'sl') {
            onModify(dragging.toolId, { sl: price });
          } else if (dragging.type === 'entry') {
            onModify(dragging.toolId, { entry: price });
          }
        }
      }
    },
    [dragging, chart, tools, onModify]
  );

  const handleMouseUp = () => {
    setDragging(null);
  };

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        zIndex: 5,
      }}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      {tools.map((tool) => {
        const coords = calcCoords(tool);
        if (!coords) return null;

        const { entryY, tpY, slY } = coords;
        const isLong = tool.direction === 'buy';
        const tpTop = Math.min(entryY, tpY);
        const tpH = Math.abs(entryY - tpY);
        const slTop = Math.min(entryY, slY);
        const slH = Math.abs(entryY - slY);

        const pips = tool.symbol.includes('JPY') ? 100 : 10000;
        const tpDist = Math.abs(tool.tp - tool.entry);
        const slDist = Math.abs(tool.entry - tool.sl);
        const tpPct = (tpDist / tool.entry * 100).toFixed(3);
        const slPct = (slDist / tool.entry * 100).toFixed(3);
        const rr = (tpDist / slDist).toFixed(2);
        const tpAmt = (tpDist * tool.qty * 100).toFixed(2);
        const slAmt = (slDist * tool.qty * 100).toFixed(2);
        const livePnl = (
          (isLong ? tool.currentPrice - tool.entry : tool.entry - tool.currentPrice) *
          tool.qty *
          100
        ).toFixed(3);

        return (
          <div key={tool.id} style={{ position: 'absolute', left: 40, right: 60 }}>
            {/* TP Zone — green */}
            <div
              style={{
                position: 'absolute',
                top: tpTop,
                height: Math.max(2, tpH),
                left: 0,
                right: 0,
                background: 'rgba(38,166,154,0.15)',
                borderTop: '1px solid #26a69a',
                pointerEvents: 'none',
              }}
            />

            {/* SL Zone — red */}
            <div
              style={{
                position: 'absolute',
                top: slTop,
                height: Math.max(2, slH),
                left: 0,
                right: 0,
                background: 'rgba(239,83,80,0.15)',
                borderBottom: '1px solid #ef5350',
                pointerEvents: 'none',
              }}
            />

            {/* TP Label */}
            <div
              style={{
                position: 'absolute',
                top: tpTop - 24,
                right: 0,
                background: 'rgba(38,166,154,0.9)',
                color: '#fff',
                padding: '3px 10px',
                borderRadius: 4,
                fontSize: 11,
                fontFamily: 'monospace',
                whiteSpace: 'nowrap',
                pointerEvents: 'auto',
              }}
            >
              Target: {tpDist.toFixed(3)} ({tpPct}%) {Math.round(tpDist * pips)}, Amount: {tpAmt}
            </div>

            {/* Entry / P&L Label */}
            <div
              style={{
                position: 'absolute',
                top: entryY - 20,
                right: 0,
                background: 'rgba(30,60,120,0.9)',
                color: '#fff',
                padding: '5px 10px',
                borderRadius: 4,
                fontSize: 11,
                fontFamily: 'monospace',
                whiteSpace: 'nowrap',
                pointerEvents: 'auto',
              }}
            >
              <div>Open P&L: {livePnl}, Qty: {tool.qty}</div>
              <div>Risk/Reward Ratio: {rr}</div>
            </div>

            {/* SL Label */}
            <div
              style={{
                position: 'absolute',
                top: slY + 4,
                right: 0,
                background: 'rgba(239,83,80,0.9)',
                color: '#fff',
                padding: '3px 10px',
                borderRadius: 4,
                fontSize: 11,
                fontFamily: 'monospace',
                whiteSpace: 'nowrap',
                pointerEvents: 'auto',
              }}
            >
              Stop: {slDist.toFixed(3)} ({slPct}%) {Math.round(slDist * pips)}, Amount: {slAmt}
            </div>

            {/* 5 Drag handles — corners + midpoints */}
            {[
              { top: tpY - 4, left: '50%', cursor: 'ns-resize', type: 'tp' },
              { top: entryY - 4, left: 0, cursor: 'ns-resize', type: 'entry' },
              { top: entryY - 4, left: '50%', cursor: 'move', type: 'move' },
              { top: entryY - 4, right: 0, cursor: 'ns-resize', type: 'entry' },
              { top: slY - 4, left: '50%', cursor: 'ns-resize', type: 'sl' },
            ].map((h, idx) => (
              <div
                key={idx}
                onMouseDown={(e) => {
                  e.preventDefault();
                  setDragging({ toolId: tool.id, type: h.type });
                }}
                style={{
                  position: 'absolute',
                  top: h.top,
                  left: h.left === '50%' ? '50%' : (h.left !== undefined ? h.left : 'auto'),
                  right: h.right,
                  width: 8,
                  height: 8,
                  borderRadius: 1,
                  background: '#3b82f6',
                  border: '1px solid #fff',
                  cursor: h.cursor,
                  transform: 'translateX(-50%)',
                  zIndex: 10,
                  pointerEvents: 'auto',
                }}
              />
            ))}

            {/* Close ✕ button on entry line */}
            <button
              onMouseDown={() => onClose(tool.id)}
              style={{
                position: 'absolute',
                top: entryY - 10,
                left: 0,
                background: 'rgba(239,83,80,0.8)',
                border: 'none',
                borderRadius: 3,
                color: '#fff',
                width: 18,
                height: 18,
                cursor: 'pointer',
                fontSize: 11,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                pointerEvents: 'auto',
              }}
            >
              ✕
            </button>
          </div>
        );
      })}
    </div>
  );
}
