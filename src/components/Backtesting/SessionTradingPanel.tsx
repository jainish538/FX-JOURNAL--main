import { useState, useEffect } from 'react';
import { Target, Shield, TrendingDown, TrendingUp } from 'lucide-react';
import { cn, formatCurrency } from '../../lib/utils';

interface SessionTradingPanelProps {
  balance: number;
  currentPrice: number;
  symbol: string;
  onExecute: (params: {
    direction: 'BUY' | 'SELL',
    type: 'MARKET' | 'LIMIT' | 'STOP',
    lotSize: number,
    riskPercent: number,
    entryPrice: number,
    stopLoss: number | null,
    takeProfit: number | null
  }) => void;
  riskPerTradePct?: number;
}

function contractSizeForSymbol(symbol: string): number {
  const normalized = symbol.toUpperCase().replace(/[^A-Z]/g, '');
  if (normalized.includes('XAU')) return 100;
  if (normalized.includes('XAG')) return 5000;
  if (normalized.includes('BTC') || normalized.includes('ETH')) return 1;
  return 100000;
}

export default function SessionTradingPanel({ 
  balance, 
  currentPrice,
  symbol,
  onExecute,
  riskPerTradePct = 1
}: SessionTradingPanelProps) {
  const [tradeType, setTradeType] = useState<'MARKET' | 'LIMIT' | 'STOP'>('MARKET');
  const [direction, setDirection] = useState<'BUY' | 'SELL'>('BUY');
  const [lotSize, setLotSize] = useState(0.1);
  const [riskPercent, setRiskPercent] = useState(riskPerTradePct);
  const [entryPrice, setEntryPrice] = useState(currentPrice);
  const [sl, setSl] = useState<number | ''>('');
  const [tp, setTp] = useState<number | ''>('');
  const [validationError, setValidationError] = useState<string | null>(null);

  // Auto-update entry price for market orders
  useEffect(() => {
    if (tradeType === 'MARKET') {
      setEntryPrice(currentPrice);
    }
  }, [currentPrice, tradeType]);

  useEffect(() => {
    setRiskPercent(riskPerTradePct);
  }, [riskPerTradePct]);

  const isLong = direction === 'BUY';
  const stopLossValue = typeof sl === 'number' ? sl : null;
  const takeProfitValue = typeof tp === 'number' ? tp : null;
  const invalidStopLoss = stopLossValue !== null && ((isLong && stopLossValue >= entryPrice) || (!isLong && stopLossValue <= entryPrice));
  const invalidTakeProfit = takeProfitValue !== null && ((isLong && takeProfitValue <= entryPrice) || (!isLong && takeProfitValue >= entryPrice));
  const levelsMatch = stopLossValue !== null && takeProfitValue !== null && stopLossValue === takeProfitValue;
  const invalidLimit = tradeType === 'LIMIT' && ((isLong && entryPrice >= currentPrice) || (!isLong && entryPrice <= currentPrice));
  const invalidStop = tradeType === 'STOP' && ((isLong && entryPrice <= currentPrice) || (!isLong && entryPrice >= currentPrice));
  const rr = stopLossValue !== null && takeProfitValue !== null && !invalidStopLoss && !invalidTakeProfit
    ? Math.abs(takeProfitValue - entryPrice) / Math.abs(entryPrice - stopLossValue)
    : 0;
  const contractSize = contractSizeForSymbol(symbol);
  const estimatedRiskAmount = stopLossValue !== null
    ? Math.abs(entryPrice - stopLossValue) * Math.max(0, lotSize) * contractSize
    : (balance * riskPercent) / 100;
  const estimatedRewardAmount = takeProfitValue !== null
    ? Math.abs(takeProfitValue - entryPrice) * Math.max(0, lotSize) * contractSize
    : 0;

  const handleExecute = () => {
    if (lotSize <= 0) {
      setValidationError('Lot size must be greater than zero.');
      return;
    }
    if (stopLossValue !== null && stopLossValue === entryPrice) {
      setValidationError('Stop loss cannot equal the entry price.');
      return;
    }
    if (takeProfitValue !== null && takeProfitValue === entryPrice) {
      setValidationError('Take profit cannot equal the entry price.');
      return;
    }
    if (invalidStopLoss) {
      setValidationError(isLong ? 'For BUY, stop loss must be below entry.' : 'For SELL, stop loss must be above entry.');
      return;
    }
    if (invalidTakeProfit) {
      setValidationError(isLong ? 'For BUY, take profit must be above entry.' : 'For SELL, take profit must be below entry.');
      return;
    }
    if (levelsMatch) {
      setValidationError('Stop loss and take profit cannot be the same price.');
      return;
    }
    if (invalidLimit) {
      setValidationError(isLong ? 'BUY LIMIT entry must be below current price.' : 'SELL LIMIT entry must be above current price.');
      return;
    }
    if (invalidStop) {
      setValidationError(isLong ? 'BUY STOP entry must be above current price.' : 'SELL STOP entry must be below current price.');
      return;
    }

    setValidationError(null);
    onExecute({
      direction,
      type: tradeType,
      lotSize,
      riskPercent,
      entryPrice,
      stopLoss: stopLossValue,
      takeProfit: takeProfitValue
    });
  };

  return (
    <div className="space-y-5 pb-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-md bg-white text-black flex items-center justify-center">
            <Target className="w-4 h-4" />
          </div>
          <h4 className="text-[11px] font-black text-white uppercase tracking-[4px]">Terminal</h4>
        </div>
        <div className="px-3 py-1 bg-white/5 rounded-lg border border-white/5 text-[9px] font-black text-white/40 uppercase tracking-widest">
          {symbol}
        </div>
      </div>

      {/* Order Type Tabs */}
      <div className="flex p-1 bg-black/40 rounded-md border border-white/10">
        {['MARKET', 'LIMIT', 'STOP'].map(t => (
          <button
            key={t}
            onClick={() => setTradeType(t as any)}
            className={cn(
              "flex-1 py-2 text-[9px] font-black uppercase tracking-widest transition-all rounded-lg",
              tradeType === t ? "bg-white text-black" : "text-white/30 hover:bg-white/10 hover:text-white"
            )}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Direction Toggle */}
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => setDirection('BUY')}
          className={cn(
            "py-3 rounded-md text-[10px] font-black uppercase tracking-[3px] border transition-all flex items-center justify-center gap-2",
            direction === 'BUY' ? "bg-white border-white text-black shadow-lg shadow-white/10" : "bg-white/5 border-white/10 text-white/40"
          )}
        >
          <TrendingUp className="w-3.5 h-3.5" /> LONG
        </button>
        <button
          onClick={() => setDirection('SELL')}
          className={cn(
            "py-3 rounded-md text-[10px] font-black uppercase tracking-[3px] border transition-all flex items-center justify-center gap-2",
            direction === 'SELL' ? "bg-red-500 border-red-500 text-white shadow-lg shadow-red-500/10" : "bg-white/5 border-white/10 text-white/40"
          )}
        >
          <TrendingDown className="w-3.5 h-3.5" /> SHORT
        </button>
      </div>

      {/* Inputs */}
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-[8px] font-black text-white/20 uppercase tracking-widest ml-1">Lot Size</label>
            <input 
              type="number" 
              step="0.01"
              value={lotSize}
              onChange={e => setLotSize(Number(e.target.value))}
              className="w-full bg-black/40 border border-white/10 rounded-md p-3 text-[11px] font-black text-white outline-none focus:border-white/40"
            />
          </div>
          <div className="space-y-2">
            <label className="text-[8px] font-black text-white/20 uppercase tracking-widest ml-1">Risk %</label>
            <input 
              type="number" 
              step="0.1"
              value={riskPercent}
              onChange={e => setRiskPercent(Number(e.target.value))}
              className="w-full bg-black/40 border border-white/10 rounded-md p-3 text-[11px] font-black text-white outline-none focus:border-white/40"
            />
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-[8px] font-black text-white/20 uppercase tracking-widest ml-1">Entry Price</label>
          <input 
            type="number" 
            step="0.00001"
            value={entryPrice}
            onChange={e => setEntryPrice(Number(e.target.value))}
            readOnly={tradeType === 'MARKET'}
            className={cn(
              "w-full bg-black/40 border border-white/10 rounded-md p-3 text-[11px] font-black text-white outline-none focus:border-white/40",
              tradeType === 'MARKET' && "opacity-50 cursor-not-allowed"
            )}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-[8px] font-black text-white/20 uppercase tracking-widest ml-1">Stop Loss</label>
            <input 
              type="number" 
              step="0.00001"
              placeholder="0.00000"
              value={sl}
              onChange={e => setSl(e.target.value === '' ? '' : Number(e.target.value))}
              className="w-full bg-black/40 border border-white/10 rounded-md p-3 text-[11px] font-black text-white outline-none focus:border-red-500/40"
            />
          </div>
          <div className="space-y-2">
            <label className="text-[8px] font-black text-white/20 uppercase tracking-widest ml-1">Take Profit</label>
            <input 
              type="number" 
              step="0.00001"
              placeholder="0.00000"
              value={tp}
              onChange={e => setTp(e.target.value === '' ? '' : Number(e.target.value))}
              className="w-full bg-black/40 border border-white/10 rounded-md p-3 text-[11px] font-black text-white outline-none focus:border-white/40"
            />
          </div>
        </div>
      </div>

      {/* Metrics */}
      <div className="p-4 bg-white/[0.03] border border-white/10 rounded-md space-y-3">
        <div className="flex justify-between items-center">
          <span className="text-[8px] font-black text-white/20 uppercase tracking-widest">Risk Amount</span>
          <span className="text-[10px] font-black text-red-500">{formatCurrency(estimatedRiskAmount)}</span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-[8px] font-black text-white/20 uppercase tracking-widest">Reward</span>
          <span className="text-[10px] font-black text-emerald-300">{formatCurrency(estimatedRewardAmount)}</span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-[8px] font-black text-white/20 uppercase tracking-widest">Risk/Reward</span>
          <span className="text-[10px] font-black text-white">1 : {rr.toFixed(2)}</span>
        </div>
      </div>

      {/* Execute Button */}
      <button 
        onClick={handleExecute}
        className={cn(
          "w-full py-4 rounded-md text-[11px] font-black uppercase tracking-[4px] shadow-2xl transition-all active:scale-95",
          direction === 'BUY' ? "bg-white text-black hover:bg-zinc-200" : "bg-red-500 text-white hover:bg-red-600"
        )}
      >
        EXECUTE {direction}
      </button>

      {validationError && (
        <div className="mt-3 rounded-md border border-red-500/20 bg-red-500/10 px-3 py-2 text-[11px] font-bold text-red-200">
          {validationError}
        </div>
      )}

      <div className="flex items-center gap-3 p-4 bg-sky-500/5 border border-sky-500/10 rounded-md">
        <Shield className="w-4 h-4 text-sky-300" />
        <span className="text-[8px] font-black text-sky-200/60 uppercase tracking-widest leading-tight">
          Slippage, spread, and risk are simulated inside this replay.
        </span>
      </div>
    </div>
  );
}
