import React, { useState, useEffect, useCallback } from 'react';
import { X } from 'lucide-react';
import { cn, formatCurrency } from '../../lib/utils';
import { PositionToolState } from '../../types';
import { getPositionBoxWidth } from '../../lib/positionSizing';

interface PositionToolOverlayProps {
  tool: PositionToolState;
  chart: any;
  series: any;
  container: HTMLDivElement;
  onUpdate: (updates: Partial<PositionToolState>) => void;
  onExecute: (tool: PositionToolState) => void;
  onClose: () => void;
  accountBalance: number;
  currentPrice: number;
}

export default function PositionToolOverlay({
  tool,
  chart,
  series,
  container,
  onUpdate,
  onExecute,
  onClose,
  accountBalance,
  currentPrice
}: PositionToolOverlayProps) {
  const [coords, setCoords] = useState<{ entry: number; tp: number; sl: number; left: number; width: number } | null>(null);
  const [dragType, setDragType] = useState<'entry' | 'tp' | 'sl' | null>(null);

  const updateCoords = useCallback(() => {
    if (!chart || !series || !container) return;

    const entryY = series.priceToCoordinate(tool.entryPrice);
    const tpY = series.priceToCoordinate(tool.tpPrice);
    const slY = series.priceToCoordinate(tool.slPrice);
    let entryX = chart.timeScale().timeToCoordinate(tool.entryTime);
    if (entryX === null) {
      entryX = Math.max(24, container.clientWidth * 0.34);
    }

    if (entryY === null || tpY === null || slY === null || entryX === null) {
      setCoords(null);
      return;
    }

    setCoords({
      entry: entryY,
      tp: tpY,
      sl: slY,
      left: Math.max(8, entryX - getPositionBoxWidth(chart, container.clientWidth) / 2),
      width: getPositionBoxWidth(chart, container.clientWidth),
    });
  }, [chart, series, container, tool]);

  useEffect(() => {
    updateCoords();
    const handler = () => requestAnimationFrame(updateCoords);
    chart.timeScale().subscribeVisibleLogicalRangeChange(handler);
    return () => chart.timeScale().unsubscribeVisibleLogicalRangeChange(handler);
  }, [updateCoords]);

  const handlePointerDown = (e: React.PointerEvent, type: 'entry' | 'tp' | 'sl') => {
    e.stopPropagation();
    setDragType(type);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragType || !chart || !series || !container) return;
    const rect = container.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const price = series.coordinateToPrice(y);
    if (price) {
      if (dragType === 'entry') onUpdate({ entryPrice: price });
      else if (dragType === 'tp') onUpdate({ tpPrice: price });
      else if (dragType === 'sl') onUpdate({ slPrice: price });
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    setDragType(null);
    (e.target as HTMLElement).releasePointerCapture(e.pointerId);
  };

  if (!coords) return null;

  const isLong = tool.type === 'LONG';
  const priceDiff = isLong ? tool.tpPrice - tool.entryPrice : tool.entryPrice - tool.tpPrice;
  const slDiff = isLong ? tool.entryPrice - tool.slPrice : tool.slPrice - tool.entryPrice;
  const rr = priceDiff / slDiff;
  const openPnL = ((currentPrice - tool.entryPrice) * (isLong ? 1 : -1)) * (tool.lotSize * 100000);

  const tpDollar = priceDiff * (tool.lotSize * 100000);
  const tpPercent = (priceDiff / tool.entryPrice) * 100;
  const slDollar = slDiff * (tool.lotSize * 100000);
  const slPercent = (slDiff / tool.entryPrice) * 100;

  const tpHeight = Math.abs(coords.tp - coords.entry);
  const slHeight = Math.abs(coords.sl - coords.entry);

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden" onPointerMove={handlePointerMove}>
      {/* Target & Stop Zones */}
      <div style={{ position: 'absolute', left: coords.left, top: isLong ? coords.tp : coords.entry, width: coords.width, height: tpHeight, background: isLong ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)', borderLeft: `2px solid ${isLong ? '#10b981' : '#ef4444'}` }} />
      <div style={{ position: 'absolute', left: coords.left, top: isLong ? coords.entry : coords.sl, width: coords.width, height: slHeight, background: isLong ? 'rgba(239, 68, 68, 0.15)' : 'rgba(16, 185, 129, 0.15)', borderLeft: `2px solid ${isLong ? '#ef4444' : '#10b981'}` }} />

      {/* Widget */}
      <div className="absolute flex flex-col pointer-events-auto" style={{ left: coords.left + coords.width + 10, top: Math.min(coords.tp, coords.entry, coords.sl) - 20, width: 280 }}>
        <div className={cn("p-3 rounded-t-xl border border-white/10 flex flex-col gap-1", isLong ? "bg-[#10b981]" : "bg-[#ef4444]")}>
          <div className="flex items-center justify-between text-[10px] font-black uppercase text-white">
             <div>Target: <span className="text-orange-200">{formatCurrency(tpDollar)}</span></div>
             <div className="text-blue-100">({tpPercent.toFixed(2)}%)</div>
          </div>
          <div className="flex items-center justify-between text-[9px] font-bold text-white/70 uppercase">
             <span>{Math.round(priceDiff * 10000)} Pips</span>
             <span>Result: {formatCurrency(accountBalance + tpDollar)}</span>
          </div>
        </div>

        <div className="bg-[#1a1b1e] border-x border-white/10 p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex flex-col">
              <span className="text-[8px] font-black text-white/30 uppercase tracking-widest">Open P&L</span>
              <span className={cn("text-lg font-black tabular-nums", openPnL >= 0 ? "text-accent" : "text-red-500")}>
                {openPnL >= 0 ? '+' : ''}{formatCurrency(openPnL)}
              </span>
            </div>
            <div className="text-right">
              <span className="text-[8px] font-black text-white/30 uppercase tracking-widest block">Lot Size</span>
              <span className="text-sm font-black text-white">{tool.lotSize}</span>
            </div>
          </div>
          <div className="h-px bg-white/5" />
          <div className="flex items-center justify-between">
             <span className="text-[10px] font-black text-blue-400 uppercase tracking-wider">R:R {rr.toFixed(2)}</span>
             <div className="flex items-center gap-2">
                <button onClick={() => onExecute(tool)} className="px-3 py-1.5 bg-accent text-black text-[9px] font-black rounded uppercase tracking-widest hover:brightness-110 active:scale-95 transition-all">Open Position</button>
                <button onClick={onClose} className="p-1 hover:bg-white/10 rounded-md transition-colors"><X className="w-4 h-4 text-white/40" /></button>
             </div>
          </div>
        </div>

        <div className={cn("p-3 rounded-b-xl border border-white/10 flex flex-col gap-1", isLong ? "bg-[#ef4444]" : "bg-[#10b981]")}>
          <div className="flex items-center justify-between text-[10px] font-black uppercase text-white">
             <div>Stop: <span className="text-orange-200">{formatCurrency(slDollar)}</span></div>
             <div className="text-blue-100">({slPercent.toFixed(2)}%)</div>
          </div>
          <div className="flex items-center justify-between text-[9px] font-bold text-white/70 uppercase">
             <span>{Math.round(slDiff * 10000)} Pips</span>
             <span>Result: {formatCurrency(accountBalance - slDollar)}</span>
          </div>
        </div>
      </div>

      {/* Handles */}
      {[
        { type: 'tp', y: coords.tp, color: '#3b82f6' },
        { type: 'entry', y: coords.entry, color: 'white' },
        { type: 'sl', y: coords.sl, color: '#ef4444' }
      ].map(h => (
        <div 
          key={h.type}
          onPointerDown={(e) => handlePointerDown(e, h.type as any)}
          onPointerUp={handlePointerUp}
          style={{ position: 'absolute', left: coords.left + coords.width / 2 - 4, top: h.y - 4, width: 8, height: 8, background: h.color, border: '1px solid black', cursor: 'ns-resize', pointerEvents: 'auto', borderRadius: '2px' }} 
        />
      ))}
    </div>
  );
}
