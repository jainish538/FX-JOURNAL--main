import { Time } from 'lightweight-charts';

export type TradeType = 'Long' | 'Short';

export interface Strategy {
  id: string;
  user_id?: string;
  userId?: string;
  name: string;
  description?: string;
  entry_criteria?: string;
  exit_criteria?: string;
  risk_rules?: string;
  timing?: string;
  timezone?: string;
  tags?: string[];
  created_at?: string;
  updated_at?: string;
}

export interface Trade {
  id: string;
  userId?: string;
  symbol: string;
  type: TradeType;
  entryPrice: number;
  exitPrice?: number;
  quantity: number;
  entryDate: string;
  exitDate?: string;
  pnl?: number;
  status: 'Open' | 'Closed' | string;
  notes?: string;
  emotions?: string[];
  lessonsLearned?: string[];
  rating?: number | null;
  riskReward?: string;
  tags?: string[];
  screenshots?: string[];
  executionChecklist?: string[];
  analysis?: {
    preTrade?: string;
    postTrade?: string;
  };
  aiSummary?: string;
  strategyId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface LoungeMessage {
  id: string;
  user_id?: string;
  userId?: string;
  content: string;
  text?: string;
  type?: string;
  sender_name?: string;
  is_admin?: boolean;
  created_at?: string;
  createdAt?: string;
  author?: string;
  username?: string;
  avatar_url?: string;
  trade_id?: string;
  trade_data?: any;
  trade?: Trade;
}

export interface DrawingPoint {
  time: string | number;
  price: number;
}

export interface PositionToolState {
  id: string;
  type: 'LONG' | 'SHORT';
  entryPrice: number;
  entryTime: string | number;
  tpPrice: number;
  slPrice: number;
  lotSize: number;
  isActive: boolean;
}

export interface Drawing {
  id: string;
  session_id: string;
  user_id: string;
  type: 'Trend Line' | 'Horizontal Line' | 'Horizontal Ray' | 'Vertical Line' | 'Rectangle' | 'Circle' | 'Crosshair' | 'Text' | 'Long Position' | 'Short Position' | 'Arrow' | 'Ray' | 'Fib Retracement' | 'Freehand';
  data: {
    points: DrawingPoint[];
    style: {
      color: string;
      fillColor?: string;
      lineWidth?: number;
      lineStyle?: 'solid' | 'dashed' | 'dotted';
      fontSize?: number;
    };
    text?: string;
  };
  created_at: string;
}

export interface BacktestSession {
  id: string;
  user_id: string;
  symbol: string;
  timeframe: string;
  name: string;
  start_date: string;
  end_date: string;
  starting_balance: number;
  current_balance: number;
  current_candle_index: number;
  current_candle_time?: string;
  status: 'active' | 'completed' | 'archived';
  created_at: string;
  updated_at: string;
  spread: number;
  commission: number;
  risk_per_trade_pct: number;
  settings?: any;
  currency?: string;
  slippage?: number;
  mode?: 'manual' | 'strategy';
}

export interface SessionTrade {
  id: string;
  session_id: string;
  user_id: string;
  symbol: string;
  side: 'buy' | 'sell';
  status: 'open' | 'closed' | string;
  entry_time: string;
  exit_time?: string | null;
  entry_price: number;
  exit_price?: number | null;
  quantity: number;
  stop_loss?: number | null;
  take_profit?: number | null;
  commission?: number;
  profit?: number;
  return_pct?: number;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface Candle {
  time: string | number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export interface EquitySnapshot {
  id: string;
  session_id: string;
  trade_id?: string;
  time: string;
  balance: number;
  equity: number;
}

export type ViewType = 'Dashboard' | 'Trades' | 'Journal' | 'Analysis' | 'Performance' | 'Trade Analysis' | 'Traders Lounge' | 'Tools' | 'Settings' | 'AI Report' | 'Market' | 'AI Assistant' | 'Backtesting' | 'PineScripts';
